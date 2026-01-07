use parking_lot::RwLock;
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{Emitter, State};

#[cfg(windows)]
use windows::{
    core::PCWSTR,
    Win32::UI::Shell::{
        SHFileOperationW, FOF_ALLOWUNDO, FOF_NOCONFIRMATION, FOF_NOERRORUI,
        FOF_SILENT, FO_DELETE, SHFILEOPSTRUCTW,
    },
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileEntry {
    pub id: String,
    pub path: String,
    pub name: String,
    pub size: u64,
    pub is_dir: bool,
    pub children: Vec<FileEntry>,
    pub extension: Option<String>,
    pub modified: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanProgress {
    pub scanned: u64,
    pub total_size: u64,
    pub current_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DriveInfo {
    pub letter: String,
    pub total_size: u64,
    pub free_size: u64,
    pub label: String,
}

pub struct AppState {
    pub file_tree: RwLock<Option<FileEntry>>,
    pub flat_files: RwLock<HashMap<String, FileEntry>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            file_tree: RwLock::new(None),
            flat_files: RwLock::new(HashMap::new()),
        }
    }
}

#[tauri::command]
async fn get_drives() -> Result<Vec<DriveInfo>, String> {
    let mut drives = Vec::new();

    #[cfg(windows)]
    {
        for letter in b'A'..=b'Z' {
            let drive_path = format!("{}:\\", letter as char);
            if let Ok(metadata) = fs::metadata(&drive_path) {
                if metadata.is_dir() {
                    // Get disk space info
                    let (total, free) = get_disk_space(&drive_path);
                    let label = get_volume_label(&drive_path);
                    drives.push(DriveInfo {
                        letter: format!("{}:", letter as char),
                        total_size: total,
                        free_size: free,
                        label,
                    });
                }
            }
        }
    }

    Ok(drives)
}

#[cfg(windows)]
fn get_disk_space(path: &str) -> (u64, u64) {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;

    let wide_path: Vec<u16> = OsStr::new(path).encode_wide().chain(Some(0)).collect();
    let mut free_bytes_available: u64 = 0;
    let mut total_bytes: u64 = 0;
    let mut total_free_bytes: u64 = 0;

    unsafe {
        let _ = GetDiskFreeSpaceExW(
            PCWSTR::from_raw(wide_path.as_ptr()),
            Some(&mut free_bytes_available),
            Some(&mut total_bytes),
            Some(&mut total_free_bytes),
        );
    }

    (total_bytes, total_free_bytes)
}

#[cfg(windows)]
fn get_volume_label(path: &str) -> String {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows::Win32::Storage::FileSystem::GetVolumeInformationW;

    let wide_path: Vec<u16> = OsStr::new(path).encode_wide().chain(Some(0)).collect();
    let mut volume_name: [u16; 261] = [0; 261];

    unsafe {
        let result = GetVolumeInformationW(
            PCWSTR::from_raw(wide_path.as_ptr()),
            Some(&mut volume_name),
            None,
            None,
            None,
            None,
        );
        if result.is_ok() {
            let len = volume_name.iter().position(|&c| c == 0).unwrap_or(0);
            return String::from_utf16_lossy(&volume_name[..len]);
        }
    }
    "Local Disk".to_string()
}

#[tauri::command]
async fn scan_drive(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    drive: String,
) -> Result<FileEntry, String> {
    let drive_path = format!("{}\\", drive);

    // Build file tree using parallel walking
    let root = scan_directory_parallel(&app, &drive_path, 0).map_err(|e| e.to_string())?;

    // Store in state
    *state.file_tree.write() = Some(root.clone());

    // Build flat map for quick lookups
    let mut flat_map = HashMap::new();
    build_flat_map(&root, &mut flat_map);
    *state.flat_files.write() = flat_map;

    Ok(root)
}

fn scan_directory_parallel(
    app: &tauri::AppHandle,
    path: &str,
    depth: usize,
) -> Result<FileEntry, std::io::Error> {
    let path_buf = PathBuf::from(path);
    let name = path_buf
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| path.to_string());

    let metadata = fs::metadata(path)?;
    let is_dir = metadata.is_dir();

    let mut entry = FileEntry {
        id: path.to_string(),
        path: path.to_string(),
        name,
        size: 0,
        is_dir,
        children: Vec::new(),
        extension: path_buf
            .extension()
            .map(|e| e.to_string_lossy().to_string()),
        modified: metadata
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_secs()),
    };

    if is_dir {
        // Emit progress for UI updates
        if depth < 3 {
            let _ = app.emit(
                "scan-progress",
                ScanProgress {
                    scanned: 0,
                    total_size: 0,
                    current_path: path.to_string(),
                },
            );
        }

        // Read directory entries
        let entries: Vec<_> = match fs::read_dir(path) {
            Ok(rd) => rd.filter_map(|e| e.ok()).collect(),
            Err(_) => return Ok(entry),
        };

        // Parallel processing for directories
        let children: Vec<FileEntry> = entries
            .par_iter()
            .filter_map(|e| {
                let child_path = e.path();
                let child_path_str = child_path.to_string_lossy().to_string();

                // Skip system directories and junctions
                if should_skip_path(&child_path_str) {
                    return None;
                }

                scan_directory_parallel(app, &child_path_str, depth + 1).ok()
            })
            .collect();

        entry.size = children.iter().map(|c| c.size).sum();
        entry.children = children;
    } else {
        entry.size = metadata.len();
    }

    Ok(entry)
}

fn should_skip_path(path: &str) -> bool {
    let lower = path.to_lowercase();
    lower.contains("$recycle.bin")
        || lower.contains("system volume information")
        || lower.contains("\\$")
        || lower.ends_with("pagefile.sys")
        || lower.ends_with("hiberfil.sys")
        || lower.ends_with("swapfile.sys")
}

fn build_flat_map(entry: &FileEntry, map: &mut HashMap<String, FileEntry>) {
    let mut flat_entry = entry.clone();
    flat_entry.children = Vec::new(); // Don't store children in flat map
    map.insert(entry.path.clone(), flat_entry);

    for child in &entry.children {
        build_flat_map(child, map);
    }
}

#[tauri::command]
async fn get_file_info(
    state: State<'_, AppState>,
    path: String,
) -> Result<Option<FileEntry>, String> {
    let files = state.flat_files.read();
    Ok(files.get(&path).cloned())
}

#[tauri::command]
async fn read_file_preview(path: String) -> Result<String, String> {
    let path = Path::new(&path);

    if !path.exists() || path.is_dir() {
        return Ok(String::new());
    }

    let extension = path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();

    // Only preview text-based files
    let text_extensions = [
        "txt", "md", "json", "js", "ts", "tsx", "jsx", "css", "html", "xml", "yaml", "yml",
        "toml", "ini", "cfg", "conf", "log", "csv", "rs", "py", "go", "java", "c", "cpp", "h",
        "hpp", "cs", "rb", "php", "sh", "bat", "ps1", "sql", "gitignore", "env",
    ];

    if text_extensions.contains(&extension.as_str()) {
        // Read first 50KB for preview
        match fs::read(path) {
            Ok(bytes) => {
                let preview_size = std::cmp::min(bytes.len(), 50 * 1024);
                Ok(String::from_utf8_lossy(&bytes[..preview_size]).to_string())
            }
            Err(e) => Err(e.to_string()),
        }
    } else {
        Ok(format!(
            "[binary file: {} bytes]",
            fs::metadata(path).map(|m| m.len()).unwrap_or(0)
        ))
    }
}

#[tauri::command]
async fn delete_to_recycle(paths: Vec<String>) -> Result<(), String> {
    #[cfg(windows)]
    {
        for path in paths {
            delete_to_recycle_bin(&path)?;
        }
    }
    Ok(())
}

#[cfg(windows)]
fn delete_to_recycle_bin(path: &str) -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    // Path must be double-null terminated
    let wide_path: Vec<u16> = OsStr::new(path).encode_wide().chain(Some(0)).chain(Some(0)).collect();

    let mut file_op = SHFILEOPSTRUCTW {
        hwnd: windows::Win32::Foundation::HWND::default(),
        wFunc: FO_DELETE,
        pFrom: PCWSTR::from_raw(wide_path.as_ptr()),
        pTo: PCWSTR::null(),
        fFlags: (FOF_ALLOWUNDO.0 | FOF_NOCONFIRMATION.0 | FOF_NOERRORUI.0 | FOF_SILENT.0) as u16,
        fAnyOperationsAborted: windows::Win32::Foundation::BOOL::default(),
        hNameMappings: std::ptr::null_mut(),
        lpszProgressTitle: PCWSTR::null(),
    };

    let result = unsafe { SHFileOperationW(&mut file_op) };

    if result != 0 {
        Err(format!("Failed to delete to recycle bin: error code {}", result))
    } else {
        Ok(())
    }
}

#[tauri::command]
async fn delete_permanently(paths: Vec<String>) -> Result<(), String> {
    for path in paths {
        let p = Path::new(&path);
        if p.is_dir() {
            fs::remove_dir_all(p).map_err(|e| e.to_string())?;
        } else {
            fs::remove_file(p).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
async fn show_in_explorer(path: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        std::process::Command::new("explorer")
            .args(["/select,", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn format_size(bytes: u64) -> String {
    const UNITS: &[&str] = &["B", "KB", "MB", "GB", "TB"];
    let mut size = bytes as f64;
    let mut unit_idx = 0;

    while size >= 1024.0 && unit_idx < UNITS.len() - 1 {
        size /= 1024.0;
        unit_idx += 1;
    }

    if unit_idx == 0 {
        format!("{} {}", bytes, UNITS[0])
    } else {
        format!("{:.2} {}", size, UNITS[unit_idx])
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            get_drives,
            scan_drive,
            get_file_info,
            read_file_preview,
            delete_to_recycle,
            delete_permanently,
            show_in_explorer,
            format_size,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
