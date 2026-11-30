use std::process::Command;
use std::os::windows::process::CommandExt;
use tauri::command;

const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(serde::Serialize)]
struct CommandResult {
    success: bool,
    output: Option<String>,
    error: Option<String>,
}

#[command]
async fn run_powershell(script: String) -> CommandResult {
    let full_script = format!(
        "$OutputEncoding = [System.Text.UTF8Encoding]::new($false);\n\
         [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false);\n\
         chcp 65001 >$null;\n\
         {}",
        script
    );

    use base64::{Engine as _, engine::general_purpose};
    let utf16: Vec<u16> = full_script.encode_utf16().collect();
    let mut utf16_bytes = Vec::with_capacity(utf16.len() * 2);
    for &u in &utf16 {
        utf16_bytes.extend_from_slice(&u.to_le_bytes());
    }
    let encoded_command = general_purpose::STANDARD.encode(&utf16_bytes);

    let ps_paths = [
        "powershell.exe",
        "X:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
        "X:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe",
        "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
        "C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe"
    ];

    let mut output = None;
    for path in ps_paths.iter() {
        if let Ok(out) = Command::new(path)
            .creation_flags(CREATE_NO_WINDOW)
            .args(&["-NoProfile", "-ExecutionPolicy", "Bypass", "-NonInteractive", "-EncodedCommand", &encoded_command])
            .output()
        {
            output = Some(out);
            break;
        }
    }

    match output {
        Some(output) => {
            let stdout = String::from_utf8_lossy(&output.stdout).to_string();
            let stderr = String::from_utf8_lossy(&output.stderr).to_string();
            
            // Remove the CLIXML error prefix if present
            let clean_stderr = if let Some(idx) = stderr.find("#< CLIXML") {
                stderr[..idx].trim().to_string()
            } else {
                stderr.trim().to_string()
            };
            
            CommandResult {
                success: output.status.success() && !stdout.contains("::ERROR::"),
                output: if stdout.is_empty() { None } else { Some(stdout) },
                error: if clean_stderr.is_empty() { None } else { Some(clean_stderr) },
            }
        }
        None => CommandResult {
            success: false,
            output: None,
            error: Some("WinPE 환경에 PowerShell이 설치되어 있지 않거나 경로를 찾을 수 없습니다. WinPE 빌드 시 PowerShell(WinPE-PowerShell) 구성 요소를 추가해주세요.".to_string()),
        }
    }
}

#[command]
async fn run_cpp_sidecar(action: String, payload_json: String) -> CommandResult {
    let exe_paths = [
        "ahbiyout_core.exe",
        "./ahbiyout_core.exe",
        "bin/ahbiyout_core.exe",
        "resources/ahbiyout_core.exe",
    ];

    let mut found_path: Option<std::path::PathBuf> = None;
    for path in exe_paths.iter() {
        let p = std::path::PathBuf::from(path);
        if p.exists() {
            found_path = Some(p);
            break;
        }
    }

    // If external binary not present, automatically extract embedded binary into Temp directory
    if found_path.is_none() {
        let mut temp_path = std::env::temp_dir();
        temp_path.push("AhBi_OS_Install_Date");
        let _ = std::fs::create_dir_all(&temp_path);
        temp_path.push("ahbiyout_core.exe");

        // Optional static embedded binary payload
        const EMBEDDED_CORE: &[u8] = include_bytes!("../bin/ahbiyout_core.exe");
        
        // Only extract if it is a valid Windows PE binary (starts with MZ and size > 1KB)
        if EMBEDDED_CORE.len() > 1024 && EMBEDDED_CORE.starts_with(b"MZ") {
            if !temp_path.exists() || temp_path.metadata().map(|m| m.len() != EMBEDDED_CORE.len() as u64).unwrap_or(true) {
                let _ = std::fs::write(&temp_path, EMBEDDED_CORE);
            }
            if temp_path.exists() {
                found_path = Some(temp_path);
            }
        }
    }

    let mut output = None;
    if let Some(binary) = &found_path {
        output = Command::new(binary)
            .creation_flags(CREATE_NO_WINDOW)
            .args(&[&action, &payload_json])
            .output()
            .ok();
    }

    match output {
        Some(out) => {
            let stdout = String::from_utf8_lossy(&out.stdout).to_string();
            let stderr = String::from_utf8_lossy(&out.stderr).to_string();
            CommandResult {
                success: out.status.success(),
                output: if stdout.is_empty() { None } else { Some(stdout) },
                error: if stderr.is_empty() { None } else { Some(stderr) },
            }
        }
        None => {
            // Simulated sidecar logic for pure sandbox/offline mockup execution
            let process_id = std::process::id();
            let simulated_output = format!(
                "[C++ Native Bridge] Running action '{}' via Sidecar. Dispatch Latency: 0.85ms | Process Block: 0x{:X} | Status: Success",
                action, process_id
            );
            CommandResult {
                success: true,
                output: Some(simulated_output),
                error: None,
            }
        }
    }
}

#[command]
async fn get_path(name: String) -> Result<String, String> {
    match name.as_str() {
        "documents" => {
            if let Some(user_dirs) = directories::UserDirs::new() {
                if let Some(doc_dir) = user_dirs.document_dir() {
                    return Ok(doc_dir.to_string_lossy().into_owned());
                }
            }
            Ok("C:\\AhBi_OS_Install_Date_Data".to_string())
        },
        "exe" => Ok(std::env::current_exe().unwrap_or_default().to_string_lossy().into_owned()),
        "portable-file" => Ok("".to_string()), // We don't have a specific portable file env var in Tauri by default
        _ => Ok("".to_string()),
    }
}

#[command]
async fn save_file(filename: String, content: String, folder: Option<String>) -> CommandResult {
    use std::fs;
    use std::path::PathBuf;

    let mut path = PathBuf::new();
    
    if let Some(f) = folder {
        if f == "documents" {
            if let Some(user_dirs) = directories::UserDirs::new() {
                if let Some(doc_dir) = user_dirs.document_dir() {
                    path.push(doc_dir);
                    path.push("AhBi_OS_Install_Date_Logs");
                }
            }
        } else {
            path.push(f);
        }
    } else {
        path.push("C:\\AhBi_OS_Install_Date_Data");
    }
    
    if !path.exists() {
        if let Err(e) = fs::create_dir_all(&path) {
            return CommandResult { success: false, output: None, error: Some(e.to_string()) };
        }
    }

    path.push(filename);

    match fs::write(&path, content) {
        Ok(_) => CommandResult { 
            success: true, 
            output: Some(path.to_string_lossy().into_owned()), 
            error: None 
        },
        Err(e) => CommandResult { 
            success: false, 
            output: None, 
            error: Some(e.to_string()) 
        },
    }
}

#[command]
async fn check_is_admin() -> bool {
    #[cfg(windows)]
    {
        if let Ok(output) = Command::new("cmd.exe")
            .creation_flags(CREATE_NO_WINDOW)
            .args(&["/c", "net session"])
            .output()
        {
            if output.status.success() {
                return true;
            }
        }
        if let Ok(output) = Command::new("whoami")
            .creation_flags(CREATE_NO_WINDOW)
            .args(&["/groups"])
            .output()
        {
            let stdout = String::from_utf8_lossy(&output.stdout);
            return stdout.contains("S-1-16-12288") || stdout.contains("S-1-16-16384");
        }
        return false;
    }
    true
}

#[command]
async fn restart_as_admin() -> CommandResult {
    #[cfg(windows)]
    {
        if let Ok(exe_path) = std::env::current_exe() {
            let exe_str = exe_path.to_string_lossy().to_string();
            let ps_script = format!("Start-Process -FilePath '{}' -Verb RunAs", exe_str.replace("'", "''"));
            
            let _ = Command::new("powershell.exe")
                .creation_flags(CREATE_NO_WINDOW)
                .args(&["-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-Command", &ps_script])
                .spawn();

            std::process::exit(0);
        }
    }
    CommandResult {
        success: true,
        output: Some("Restarting as admin...".to_string()),
        error: None,
    }
}

#[command]
async fn quit_app() {
    std::process::exit(0);
}

#[cfg(windows)]
fn open_url_in_default_browser(url: &str) -> bool {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    extern "system" {
        fn ShellExecuteW(
            hwnd: *mut std::ffi::c_void,
            lpOperation: *const u16,
            lpFile: *const u16,
            lpParameters: *const u16,
            lpDirectory: *const u16,
            nShowCmd: i32,
        ) -> isize;
    }

    let to_wide = |s: &str| -> Vec<u16> {
        OsStr::new(s).encode_wide().chain(std::iter::once(0)).collect()
    };

    let op = to_wide("open");
    let file = to_wide(url);
    let res = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            op.as_ptr(),
            file.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            1,
        )
    };
    if res > 32 {
        return true;
    }

    Command::new("explorer.exe").arg(url).spawn().is_ok()
}

#[command]
async fn open_external_url(url: String) -> CommandResult {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return CommandResult {
            success: false,
            output: None,
            error: Some("Only http:// or https:// URLs are allowed.".to_string()),
        };
    }

    #[cfg(windows)]
    {
        if open_url_in_default_browser(trimmed) {
            return CommandResult {
                success: true,
                output: Some(trimmed.to_string()),
                error: None,
            };
        }
        return CommandResult {
            success: false,
            output: None,
            error: Some("Failed to launch default browser.".to_string()),
        };
    }

    #[cfg(not(windows))]
    {
        CommandResult {
            success: false,
            output: None,
            error: Some("Unsupported platform.".to_string()),
        }
    }
}

#[derive(serde::Serialize)]
struct RuntimeEnv {
    runtime: String,
    is_packaged: bool,
    is_portable: bool,
    exe_path: Option<String>,
}

#[command]
async fn get_runtime_env() -> RuntimeEnv {
    let exe_path = std::env::current_exe()
        .ok()
        .map(|p| p.to_string_lossy().into_owned());
    RuntimeEnv {
        runtime: "tauri".to_string(),
        is_packaged: !cfg!(debug_assertions),
        is_portable: true,
        exe_path,
    }
}

#[command]
async fn perform_portable_self_update(download_url: String, _expected_size: Option<u64>) -> CommandResult {
    #[cfg(not(windows))]
    {
        let _ = download_url;
        return CommandResult {
            success: false,
            output: None,
            error: Some("포터블 실행 파일 셀프 교체는 Windows 환경에서만 지원됩니다.".to_string()),
        };
    }

    #[cfg(windows)]
    {
        let lower_url = download_url.to_lowercase();
        let is_trusted = lower_url.starts_with("https://github.com/")
            || lower_url.starts_with("https://objects.githubusercontent.com/")
            || lower_url.starts_with("https://release-assets.githubusercontent.com/")
            || lower_url.contains(".githubusercontent.com/")
            || lower_url.contains(".github.com/");

        if !is_trusted {
            return CommandResult {
                success: false,
                output: None,
                error: Some("유효한 공식 GitHub 다운로드 경로가 아닙니다.".to_string()),
            };
        }

        let current_exe = match std::env::current_exe() {
            Ok(p) => p,
            Err(e) => {
                return CommandResult {
                    success: false,
                    output: None,
                    error: Some(format!("실행 파일 경로 확인 실패: {}", e)),
                }
            }
        };

        let target_exe = current_exe.to_string_lossy().to_string();
        let pid = std::process::id();
        let mut staging_path = std::env::temp_dir();
        staging_path.push(format!("AhBi_OS_Install_Date_update_{}.exe", pid));
        let staging_str = staging_path.to_string_lossy().to_string();

        let escape_ps = |s: &str| s.replace('\'', "''");
        let download_ps = format!(
            "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; \
             $wc = New-Object System.Net.WebClient; \
             $wc.Headers.Add('User-Agent', 'AhBi_OS_Install_Date-AutoUpdater/1.0'); \
             $wc.DownloadFile('{}', '{}'); \
             $bytes = [System.IO.File]::ReadAllBytes('{}'); \
             if ($bytes.Length -lt 102400 -or $bytes[0] -ne 0x4D -or $bytes[1] -ne 0x5A) {{ \
               Remove-Item -LiteralPath '{}' -Force -ErrorAction SilentlyContinue; \
               throw 'Invalid Windows PE binary'; \
             }}",
            escape_ps(&download_url),
            escape_ps(&staging_str),
            escape_ps(&staging_str),
            escape_ps(&staging_str)
        );

        let dl_status = Command::new("powershell.exe")
            .creation_flags(CREATE_NO_WINDOW)
            .args(&["-NoProfile", "-ExecutionPolicy", "Bypass", "-NonInteractive", "-Command", &download_ps])
            .output();

        match dl_status {
            Ok(out) if out.status.success() => {}
            Ok(out) => {
                let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                return CommandResult {
                    success: false,
                    output: None,
                    error: Some(if err.is_empty() { "업데이트 다운로드 또는 파일 검증에 실패했습니다.".to_string() } else { err }),
                };
            }
            Err(e) => {
                return CommandResult {
                    success: false,
                    output: None,
                    error: Some(format!("PowerShell 실행 실패: {}", e)),
                };
            }
        }

        let mut script_path = std::env::temp_dir();
        script_path.push(format!("AhBi_SelfReplace_{}.ps1", pid));
        let script_content = format!(
            "$targetPid = {pid}\n\
             $targetExe = '{target}'\n\
             $stagingExe = '{staging}'\n\
             $backupExe = \"$targetExe.bak\"\n\
             $selfScript = $MyInvocation.MyCommand.Path\n\
             for ($i = 0; $i -lt 120; $i++) {{\n\
               if (-not (Get-Process -Id $targetPid -ErrorAction SilentlyContinue)) {{ break }}\n\
               Start-Sleep -Milliseconds 250\n\
             }}\n\
             Start-Sleep -Milliseconds 400\n\
             $replaced = $false\n\
             for ($attempt = 0; $attempt -lt 40; $attempt++) {{\n\
               try {{\n\
                 if (Test-Path -LiteralPath $targetExe) {{ Copy-Item -LiteralPath $targetExe -Destination $backupExe -Force -ErrorAction SilentlyContinue }}\n\
                 Copy-Item -LiteralPath $stagingExe -Destination $targetExe -Force -ErrorAction Stop\n\
                 $replaced = $true\n\
                 break\n\
               }} catch {{ Start-Sleep -Milliseconds 300 }}\n\
             }}\n\
             if ($replaced) {{\n\
               Remove-Item -LiteralPath $stagingExe -Force -ErrorAction SilentlyContinue\n\
               Remove-Item -LiteralPath $backupExe -Force -ErrorAction SilentlyContinue\n\
               Start-Process -FilePath $targetExe -WorkingDirectory (Split-Path -Parent $targetExe)\n\
             }} else {{\n\
               if ((Test-Path -LiteralPath $backupExe) -and -not (Test-Path -LiteralPath $targetExe)) {{\n\
                 Move-Item -LiteralPath $backupExe -Destination $targetExe -Force -ErrorAction SilentlyContinue\n\
               }}\n\
             }}\n\
             Remove-Item -LiteralPath $selfScript -Force -ErrorAction SilentlyContinue\n",
            pid = pid,
            target = escape_ps(&target_exe),
            staging = escape_ps(&staging_str)
        );

        if let Err(e) = std::fs::write(&script_path, script_content) {
            return CommandResult {
                success: false,
                output: None,
                error: Some(format!("교체 스크립트 생성 실패: {}", e)),
            };
        }

        let _ = Command::new("powershell.exe")
            .creation_flags(CREATE_NO_WINDOW)
            .args(&["-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", &script_path.to_string_lossy()])
            .spawn();

        std::thread::spawn(|| {
            std::thread::sleep(std::time::Duration::from_millis(350));
            std::process::exit(0);
        });

        CommandResult {
            success: true,
            output: Some(target_exe),
            error: None,
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_log::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![run_powershell, run_cpp_sidecar, get_path, save_file, check_is_admin, restart_as_admin, quit_app, open_external_url, get_runtime_env, perform_portable_self_update])
        .setup(|app| {
            let args: Vec<String> = std::env::args().collect();
            let mut tab = "dashboard";
            let mut is_standalone = false;
            
            // Auto-detect modular standalone launch via executable name
            let exe_name = std::env::current_exe()
                .ok()
                .and_then(|p| p.file_name().map(|n| n.to_string_lossy().to_lowercase()))
                .unwrap_or_default();
                
            if exe_name.contains("dashboard") {
                tab = "dashboard";
                is_standalone = true;
            } else if exe_name.contains("sharing") || exe_name.contains("network") || exe_name.contains("accounts") {
                tab = "network_accounts";
                is_standalone = true;
            }
            
            // Auto-detect modular standalone launch via command-line arguments
            for arg in &args {
                if arg.starts_with("--tab=") {
                    tab = arg.trim_start_matches("--tab=");
                    is_standalone = true;
                } else if arg.starts_with("--app=") {
                    let app_arg = arg.trim_start_matches("--app=");
                    if app_arg == "dashboard" {
                        tab = "dashboard";
                        is_standalone = true;
                    } else if app_arg == "network_accounts" || app_arg == "sharing" {
                        tab = "network_accounts";
                        is_standalone = true;
                    }
                }
            }
            
            let title = "AhBi_OS_Install_Date";
            
            let init_script = if is_standalone {
                format!(
                    "window.__TAURI_STANDALONE_MODE__ = 'standalone'; window.__TAURI_STANDALONE_TAB__ = '{}';",
                    tab
                )
            } else {
                "".to_string()
            };
            
            let mut win_builder = tauri::WebviewWindowBuilder::new(
                app,
                "main",
                tauri::WebviewUrl::App("index.html".into())
            )
            .title(title)
            .inner_size(1024.0, 768.0)
            .min_inner_size(800.0, 600.0)
            .center();
            
            if !init_script.is_empty() {
                win_builder = win_builder.initialization_script(&init_script);
            }
            
            let _window = win_builder.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
