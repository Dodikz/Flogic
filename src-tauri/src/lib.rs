#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // WebKitGTK di sebagian distro Linux (terutama Wayland + driver NVIDIA) menampilkan jendela
    // kosong bila DMABUF renderer aktif. Nonaktifkan kecuali pengguna sudah mengaturnya sendiri.
    #[cfg(target_os = "linux")]
    {
        if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .run(tauri::generate_context!())
        .expect("gagal menjalankan aplikasi Flogic");
}
