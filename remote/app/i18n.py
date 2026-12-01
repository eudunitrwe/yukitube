"""The remote's interface languages: English, Romanian, Russian, or the
system's (the default, as on Android; English when the system speaks another).

T("key", name=value) gives the current language's text; set_lang() switches.
"""

LANGS = {"en": "English", "ro": "Română", "ru": "Русский"}
LANG = "en"
CHOICE = "system"  # what was picked: "system" or one of LANGS

STRINGS = {
    # header and buttons
    "tab_chip_tip": {"en": "Switch the YouTube tab being controlled", "ro": "Schimbă tab-ul YouTube controlat",
                     "ru": "Выбрать вкладку YouTube для управления"},
    "account_signin": {"en": "Sign in with Google", "ro": "Conectează contul Google", "ru": "Войти в аккаунт Google"},
    "account_signed_in": {"en": "Google account connected", "ro": "Cont Google conectat",
                          "ru": "Аккаунт Google подключён"},
    "skin_tip": {"en": "Change skin", "ro": "Schimbă skin-ul", "ru": "Сменить скин"},
    "search_tip": {"en": "Search  (Ctrl+F)", "ro": "Caută  (Ctrl+F)", "ru": "Поиск  (Ctrl+F)"},
    "search_close": {"en": "Close the search  (Esc)", "ro": "Închide căutarea  (Esc)", "ru": "Закрыть поиск  (Esc)"},
    "tv_tip": {"en": "Video mode — watch the video in the player", "ro": "Mod video — vezi videoclipul în player",
               "ru": "Режим видео — смотреть видео в плеере"},
    "tv_waiting": {"en": "Waiting for the video…", "ro": "Aștept videoclipul…", "ru": "Ожидание видео…"},
    "tv_no_tab": {"en": "Play something to see its video here.", "ro": "Pornește ceva ca să-i vezi videoclipul aici.",
                  "ru": "Включите что-нибудь, чтобы увидеть видео здесь."},
    "tv_view_tip": {"en": "Click: play / pause · Double-click: full screen (Esc to leave)",
                    "ro": "Click: redare / pauză · Dublu-click: ecran complet (Esc ca să ieși)",
                    "ru": "Щелчок: пауза / воспроизведение · Двойной щелчок: полный экран (Esc — выход)"},
    "tv_full": {"en": "Full screen", "ro": "Ecran complet", "ru": "Полный экран"},
    "tv_full_exit": {"en": "Leave full screen  (Esc)", "ro": "Ieși din ecranul complet  (Esc)",
                     "ru": "Выйти из полного экрана  (Esc)"},
    "up_next": {"en": "Up next: {t}", "ro": "Urmează: {t}", "ru": "Далее: {t}"},
    "up_next_tip": {"en": "Click to play it now", "ro": "Click ca s-o pornești acum", "ru": "Щелчок — включить сейчас"},
    "queue_tip": {"en": "Queue — what plays next", "ro": "Coadă — ce urmează să cânte", "ru": "Очередь — что играет дальше"},
    "queue_close": {"en": "Close the queue  (Esc)", "ro": "Închide coada  (Esc)", "ru": "Закрыть очередь  (Esc)"},
    "queue_title": {"en": "QUEUE", "ro": "COADĂ", "ru": "ОЧЕРЕДЬ"},
    "queue_loading": {"en": "Loading the queue…", "ro": "Se încarcă coada…", "ru": "Загрузка очереди…"},
    "queue_empty": {"en": "Nothing plays yet. Play something and the queue appears here.",
                    "ro": "Încă nu cântă nimic. Pornește ceva și coada apare aici.",
                    "ru": "Пока ничего не играет. Включите что-нибудь, и очередь появится здесь."},
    "queue_list": {"en": "Song {i} of {n} in this playlist · click a song to jump to it",
                   "ro": "Piesa {i} din {n} în acest playlist · click pe o piesă ca să sari la ea",
                   "ru": "Песня {i} из {n} в плейлисте · щелчок — перейти к песне"},
    "queue_single": {"en": "Plays next by itself: the one marked “up next”; then YouTube's suggestions · click to play",
                     "ro": "Pornește singură după asta: cea marcată „urmează”; apoi sugestii YouTube · click ca s-o redai",
                     "ru": "Следующей сыграет отмеченная «далее»; затем рекомендации YouTube · щелчок — включить"},
    "queue_no_autoplay": {"en": "Autoplay is off in YouTube: nothing plays by itself after this · YouTube's suggestions · click to play",
                          "ro": "Autoplay e oprit în YouTube: nu pornește nimic singur după asta · sugestii YouTube · click ca s-o redai",
                          "ru": "Автовоспроизведение выключено в YouTube · рекомендации YouTube · щелчок — включить"},
    "queue_now": {"en": "playing now", "ro": "acum", "ru": "сейчас"},
    "queue_next": {"en": "up next", "ro": "urmează", "ru": "далее"},
    "lists_songs_tip": {"en": "Show the songs of this playlist", "ro": "Arată melodiile din playlist",
                        "ru": "Показать песни плейлиста"},
    "lists_tip": {"en": "Playlists — yours and the ones YouTube suggests", "ro": "Playlisturi — ale tale și cele propuse de YouTube",
                  "ru": "Плейлисты — ваши и рекомендованные YouTube"},
    "lists_close": {"en": "Close the playlists  (Esc)", "ro": "Închide playlisturile  (Esc)",
                    "ru": "Закрыть плейлисты  (Esc)"},
    "lists_mine": {"en": "MINE", "ro": "ALE MELE", "ru": "МОИ"},
    "lists_suggested": {"en": "SUGGESTED BY YOUTUBE", "ro": "PROPUSE DE YOUTUBE", "ru": "ОТ YOUTUBE"},
    "lists_back": {"en": "‹ PLAYLISTS", "ro": "‹ PLAYLISTURI", "ru": "‹ ПЛЕЙЛИСТЫ"},
    "lists_reload": {"en": "Reload", "ro": "Reîncarcă", "ru": "Обновить"},
    "lists_loading": {"en": "Loading playlists…", "ro": "Se încarcă playlisturile…", "ru": "Загрузка плейлистов…"},
    "lists_wait": {"en": "Waiting for YouTube to start…", "ro": "Aștept să pornească YouTube…",
                   "ru": "Ожидание запуска YouTube…"},
    "lists_signin": {"en": "Sign in with Google (the account button above) to see your playlists.",
                     "ro": "Conectează contul Google (butonul de cont de sus) ca să-ți vezi playlisturile.",
                     "ru": "Войдите в Google (кнопка аккаунта вверху), чтобы увидеть свои плейлисты."},
    "lists_none_mine": {"en": "Your account has no playlists yet.", "ro": "Contul tău nu are încă playlisturi.",
                        "ru": "В вашем аккаунте пока нет плейлистов."},
    "lists_none": {"en": "No playlists found. Play a few songs and try again.",
                   "ro": "N-am găsit playlisturi. Ascultă câteva melodii și încearcă din nou.",
                   "ru": "Плейлисты не найдены. Послушайте несколько песен и попробуйте снова."},
    "lists_failed": {"en": "Playlists could not be loaded: {err}", "ro": "Playlisturile nu s-au putut încărca: {err}",
                     "ru": "Не удалось загрузить плейлисты: {err}"},
    "lists_count_mine": {"en": "{n} playlists · click to play, ☰ for the songs",
        "ro": "{n} playlisturi · click ca să redai, ☰ pentru melodii",
        "ru": "Плейлистов: {n} · щелчок — воспроизвести, ☰ — песни"},
    "lists_count_suggested": {"en": "{n} playlists picked by YouTube for you · click to play, ☰ for the songs",
        "ro": "{n} playlisturi alese de YouTube pentru tine · click ca să redai, ☰ pentru melodii",
        "ru": "Плейлистов от YouTube: {n} · щелчок — воспроизвести, ☰ — песни"},
    "lists_songs_loading": {"en": "Loading “{t}”…", "ro": "Se încarcă „{t}”…", "ru": "Загрузка «{t}»…"},
    "lists_songs": {"en": "{n} songs in “{t}” · click one to play the playlist from there",
                    "ro": "{n} melodii în „{t}” · click pe una ca să redai playlistul de acolo",
                    "ru": "Песен в «{t}»: {n} · щелчок — играть плейлист с этой песни"},
    "lists_songs_none": {"en": "“{t}” has no songs that can be played.", "ro": "„{t}” nu are melodii care pot fi redate.",
                         "ru": "В «{t}» нет доступных песен."},
    "lists_play": {"en": "Play the playlist", "ro": "Redă playlistul", "ru": "Воспроизвести плейлист"},
    "lists_play_from": {"en": "Play the playlist from this song", "ro": "Redă playlistul de la melodia asta",
                        "ru": "Играть плейлист с этой песни"},
    "lists_show_songs": {"en": "Show the songs", "ro": "Arată melodiile", "ru": "Показать песни"},
    "lists_liked": {"en": "Liked videos", "ro": "Videoclipuri apreciate", "ru": "Понравившиеся"},
    "lists_watch_later": {"en": "Watch later", "ro": "De vizionat mai târziu", "ru": "Смотреть позже"},
    "compact": {"en": "Compact mode", "ro": "Mod compact", "ru": "Компактный режим"},
    "full": {"en": "Full mode", "ro": "Mod complet", "ru": "Полный режим"},
    "menu": {"en": "Menu", "ro": "Meniu", "ru": "Меню"},
    "minimize": {"en": "Minimize", "ro": "Minimizează", "ru": "Свернуть"},
    "close": {"en": "Close", "ro": "Închide", "ru": "Закрыть"},
    "like": {"en": "Like", "ro": "Like", "ru": "Нравится"},
    "save_tip": {"en": "Save to a playlist", "ro": "Salvează într-un playlist", "ru": "Сохранить в плейлист"},
    "save_loading": {"en": "Loading your playlists…", "ro": "Se încarcă playlisturile tale…",
                     "ru": "Загрузка ваших плейлистов…"},
    "save_new": {"en": "New playlist…", "ro": "Playlist nou…", "ru": "Новый плейлист…"},
    "save_new_title": {"en": "New playlist", "ro": "Playlist nou", "ru": "Новый плейлист"},
    "save_new_name": {"en": "Name (private playlist):", "ro": "Nume (playlist privat):",
                      "ru": "Название (личный плейлист):"},
    "save_none": {"en": "No playlists yet", "ro": "Încă nu ai playlisturi", "ru": "Плейлистов пока нет"},
    "save_signin": {"en": "Sign in with Google (the account button) to save to your playlists.",
                    "ro": "Conectează contul Google (butonul de cont) ca să salvezi în playlisturile tale.",
                    "ru": "Войдите в Google (кнопка аккаунта), чтобы сохранять в свои плейлисты."},
    "save_added": {"en": "Saved to {name}", "ro": "Salvat în {name}", "ru": "Сохранено в {name}"},
    "save_removed": {"en": "Removed from {name}", "ro": "Scos din {name}", "ru": "Удалено из {name}"},
    "save_failed": {"en": "Could not save: {err}", "ro": "Nu s-a putut salva: {err}",
                    "ru": "Не удалось сохранить: {err}"},
    "share_tip": {"en": "Share", "ro": "Distribuie", "ru": "Поделиться"},
    "share_at": {"en": "Copy the link at {t}", "ro": "Copiază link-ul la {t}", "ru": "Копировать ссылку на {t}"},
    "share_copied": {"en": "Link copied", "ro": "Link copiat", "ru": "Ссылка скопирована"},
    "share_browser": {"en": "Open on YouTube", "ro": "Deschide pe YouTube", "ru": "Открыть на YouTube"},
    "history_tip": {"en": "History", "ro": "Istoric", "ru": "История"},
    "history_loading": {"en": "Loading your history…", "ro": "Se încarcă istoricul…", "ru": "Загрузка истории…"},
    "history_none": {"en": "Nothing watched yet", "ro": "Încă n-ai văzut nimic", "ru": "Пока ничего не просмотрено"},
    "history_local": {"en": "Played here (sign in for your YouTube history)",
                      "ro": "Redate aici (conectează-te pentru istoricul YouTube)",
                      "ru": "Воспроизведено здесь (войдите для истории YouTube)"},
    "speed_tip": {"en": "Playback speed", "ro": "Viteza de redare", "ru": "Скорость воспроизведения"},
    "skip_tip": {"en": "Skip the ad (when possible)", "ro": "Sari peste reclamă (dacă se poate)",
                 "ru": "Пропустить рекламу (если можно)"},
    "youtube_window_tip": {"en": "Show / hide the YouTube window", "ro": "Arată / ascunde fereastra YouTube",
                           "ru": "Показать / скрыть окно YouTube"},
    "thumb_tip": {"en": "Show the tab in the browser", "ro": "Arată tab-ul în browser",
                  "ru": "Показать вкладку в браузере"},
    "play_tip": {"en": "Play / Pause  (Space)", "ro": "Play / Pauză  (Space)", "ru": "Воспроизведение / пауза  (Space)"},
    "loop_tip": {"en": "Repeat the video  (L)", "ro": "Repetă videoclipul  (L)", "ru": "Повторять видео  (L)"},
    "prev_tip": {"en": "Previous  (P)", "ro": "Anterior  (P)", "ru": "Предыдущее  (P)"},
    "rew_tip": {"en": "Back 10 s  (←)", "ro": "Înapoi 10 s  (←)", "ru": "Назад 10 с  (←)"},
    "fwd_tip": {"en": "Forward 10 s  (→)", "ro": "Înainte 10 s  (→)", "ru": "Вперёд 10 с  (→)"},
    "next_tip": {"en": "Next  (N)", "ro": "Următorul  (N)", "ru": "Следующее  (N)"},
    "stop_tip": {"en": "Stop  (S)", "ro": "Stop  (S)", "ru": "Стоп  (S)"},
    "mute_tip": {"en": "Mute  (M)", "ro": "Mut  (M)", "ru": "Без звука  (M)"},
    "volume_tip": {"en": "Volume {v}%", "ro": "Volum {v}%", "ru": "Громкость {v}%"},
    "search_placeholder": {"en": "Search YouTube or paste a link…", "ro": "Caută pe YouTube sau lipește un link…",
                           "ru": "Поиск на YouTube или вставьте ссылку…"},
    "paste_link": {"en": "Paste a YouTube link", "ro": "Lipește un link YouTube", "ru": "Вставить ссылку YouTube"},
    "paste_no_link": {"en": "No YouTube link in the clipboard", "ro": "Nu e niciun link YouTube copiat",
                      "ru": "В буфере обмена нет ссылки YouTube"},
    "link_playing": {"en": "Playing the pasted link", "ro": "Pornesc link-ul lipit", "ru": "Включаю вставленную ссылку"},

    # tray
    "play_pause": {"en": "Play / Pause", "ro": "Play / Pauză", "ru": "Воспроизведение / пауза"},
    "next": {"en": "Next", "ro": "Următorul", "ru": "Следующее"},
    "prev": {"en": "Previous", "ro": "Anterior", "ru": "Предыдущее"},
    "toggle_remote": {"en": "Show / hide the player", "ro": "Arată / ascunde telecomanda",
                      "ru": "Показать / скрыть плеер"},
    "quit": {"en": "Quit", "ro": "Ieșire", "ru": "Выход"},

    # menu
    "always_on_top": {"en": "Always on top", "ro": "Mereu deasupra", "ru": "Поверх всех окон"},
    "skin": {"en": "Skin", "ro": "Skin", "ru": "Скин"},
    "skin_retrowave": {"en": "Retrowave", "ro": "Retrowave", "ru": "Ретровейв"},
    "skin_classic": {"en": "Classic (90s)", "ro": "Clasic (anii ’90)", "ru": "Классика (90-е)"},
    "skin_win11_light": {"en": "Windows 11 (Light)", "ro": "Windows 11 (Luminos)", "ru": "Windows 11 (светлая)"},
    "skin_win11_dark": {"en": "Windows 11 (Dark)", "ro": "Windows 11 (Întunecat)", "ru": "Windows 11 (тёмная)"},
    "skin_nord": {"en": "Nord", "ro": "Nord", "ru": "Nord"},
    "skin_arch_d": {"en": "Arch_D", "ro": "Arch_D", "ru": "Arch_D"},
    "language": {"en": "Language", "ro": "Limba", "ru": "Язык"},
    "code_anim": {"en": "Code animation", "ro": "Animație cod", "ru": "Анимация кода"},
    "grid_anim": {"en": "Grid animation", "ro": "Animație grilă", "ru": "Анимация сетки"},
    "transparency": {"en": "Transparency", "ro": "Transparență", "ru": "Прозрачность"},
    "opaque": {"en": "{pct}% opaque", "ro": "{pct}% opac", "ru": "Непрозрачность {pct}%"},
    "show_youtube": {"en": "Show the YouTube window", "ro": "Arată fereastra YouTube",
                     "ru": "Показать окно YouTube"},
    "hide_youtube": {"en": "Hide the YouTube window", "ro": "Ascunde fereastra YouTube", "ru": "Скрыть окно YouTube"},
    "open_youtube": {"en": "Open YouTube", "ro": "Deschide YouTube", "ru": "Открыть YouTube"},
    "install_bridge": {"en": "Connect YukiTube (install the bridge)",
                       "ro": "Conectează YukiTube (instalează puntea)",
                       "ru": "Подключить YukiTube (установить мост)"},
    "how_connect": {"en": "How do I connect a browser?", "ro": "Cum conectez browserul?",
                    "ru": "Как подключить браузер?"},
    "about": {"en": "About {app} {version}", "ro": "Despre {app} {version}", "ru": "О программе {app} {version}"},
    "auto_tab": {"en": "Automatic (the tab that plays)", "ro": "Automat (tab-ul care cântă)",
                 "ru": "Автоматически (вкладка, которая играет)"},

    # dialogs
    "connect_title": {"en": "{app} — connecting", "ro": "{app} — conectare", "ru": "{app} — подключение"},
    "connect_help": {
        "en": "YukiTube sets up its bridge by itself. If the dot does not turn green:\n"
              "menu ⋮ → “Connect YukiTube (install the bridge)”, then click “Install”\n"
              "on the Violentmonkey page.\n\n"
              "Another browser (Chrome, Edge, your usual Firefox…): install Violentmonkey\n"
              "or Tampermonkey, then open in that browser\n"
              "http://127.0.0.1:{port}/yukitube.user.js and click Install.\n\n"
              "Then reload the YouTube tab. The dot in the corner turns green.",
        "ro": "YukiTube își instalează singur puntea. Dacă punctul nu se face verde:\n"
              "meniul ⋮ → „Conectează YukiTube (instalează puntea)”, apoi apasă\n"
              "„Install” în pagina Violentmonkey.\n\n"
              "Alt browser (Chrome, Edge, Firefox obișnuit…): instalează Violentmonkey\n"
              "sau Tampermonkey, apoi deschide în acel browser\n"
              "http://127.0.0.1:{port}/yukitube.user.js și apasă Install.\n\n"
              "Apoi reîncarcă tab-ul YouTube. Punctul din colț devine verde.",
        "ru": "YukiTube сам устанавливает мост. Если точка не становится зелёной:\n"
              "меню ⋮ → «Подключить YukiTube (установить мост)», затем нажмите\n"
              "«Install» на странице Violentmonkey.\n\n"
              "Другой браузер (Chrome, Edge, обычный Firefox…): установите Violentmonkey\n"
              "или Tampermonkey, затем откройте в этом браузере\n"
              "http://127.0.0.1:{port}/yukitube.user.js и нажмите Install.\n\n"
              "Затем перезагрузите вкладку YouTube. Точка в углу станет зелёной."},
    "about_text": {
        "en": "<b>{app} {version}</b><br>The YukiTube player.<br><br>Local port: 127.0.0.1:{port}<br>"
              "Shortcuts: Space, S (stop), ←/→, ↑/↓, M, L, N, P, Ctrl+F, Ctrl+wheel = transparency",
        "ro": "<b>{app} {version}</b><br>Playerul YukiTube.<br><br>Port local: 127.0.0.1:{port}<br>"
              "Scurtături: Space, S (stop), ←/→, ↑/↓, M, L, N, P, Ctrl+F, Ctrl+rotiță = transparență",
        "ru": "<b>{app} {version}</b><br>Плеер YukiTube.<br><br>Локальный порт: 127.0.0.1:{port}<br>"
              "Клавиши: Space, S (стоп), ←/→, ↑/↓, M, L, N, P, Ctrl+F, Ctrl+колесо = прозрачность"},
    "port_busy": {
        "en": "Cannot start the local server on port {port}.\nThe YukiTube player is probably already running.\n\n{err}",
        "ro": "Nu pot porni serverul local pe portul {port}.\nProbabil telecomanda YukiTube rulează deja.\n\n{err}",
        "ru": "Не удаётся запустить локальный сервер на порту {port}.\nВероятно, плеер YukiTube уже запущен.\n\n{err}"},
    "signin_hint": {
        "en": "Sign in in the YouTube window; it closes by itself once you are signed in.",
        "ro": "Autentifică-te în fereastra YouTube; se închide singură după ce ești conectat.",
        "ru": "Войдите в окне YouTube; оно закроется само после входа."},

    # account menu
    "signed_in_as": {"en": "✓ Signed in with Google", "ro": "✓ Conectat cu contul Google",
                     "ru": "✓ Вход через Google выполнен"},
    "switch_account": {"en": "Switch account", "ro": "Schimbă contul", "ru": "Сменить аккаунт"},
    "sign_out": {"en": "Sign out", "ro": "Deconectare", "ru": "Выйти"},

    # search results
    "play_here": {"en": "Play in the current tab", "ro": "Redă în tab-ul curent", "ru": "Воспроизвести в текущей вкладке"},
    "open_new_tab": {"en": "Open in a new tab", "ro": "Deschide într-un tab nou", "ru": "Открыть в новой вкладке"},
    "copy_link": {"en": "Copy the link", "ro": "Copiază link-ul", "ru": "Копировать ссылку"},
    "searching": {"en": "Searching “{q}”…", "ro": "Caut „{q}”…", "ru": "Ищу «{q}»…"},
    "search_failed": {"en": "Search failed: {err}", "ro": "Căutarea a eșuat: {err}", "ru": "Поиск не удался: {err}"},
    "no_results_err": {"en": "no results", "ro": "niciun rezultat", "ru": "нет результатов"},
    "search_timeout": {"en": "Search failed (timeout).", "ro": "Căutarea a eșuat (timeout).",
                       "ru": "Поиск не удался (тайм-аут)."},
    "no_results": {"en": "No results. {err}", "ro": "Niciun rezultat. {err}", "ru": "Нет результатов. {err}"},
    "hint_tab": {"en": "click = play · Ctrl/middle = new tab", "ro": "click = redă în tab · Ctrl/mijloc = tab nou",
                 "ru": "клик = играть · Ctrl/средняя = новая вкладка"},
    "hint_browser": {"en": "click = open in the browser", "ro": "click = deschide în browser",
                     "ru": "клик = открыть в браузере"},
    "results_for": {"en": "Results: {n} for “{q}”  ·  {hint}", "ro": "Rezultate: {n} pentru „{q}”  ·  {hint}",
                    "ru": "Результатов: {n} по запросу «{q}»  ·  {hint}"},

    # status
    "dot_connected": {"en": "Connected · {browser} · {n} tab(s)", "ro": "Conectat · {browser} · {n} tab(uri)",
                      "ru": "Подключено · {browser} · вкладок: {n}"},
    "dot_browser": {"en": "Browser connected · open YouTube", "ro": "Browser conectat · deschide YouTube",
                    "ru": "Браузер подключён · откройте YouTube"},
    "dot_waiting": {"en": "Waiting for YouTube…", "ro": "Aștept YouTube…", "ru": "Жду YouTube…"},
    "no_video": {"en": "No video open", "ro": "Niciun videoclip deschis", "ru": "Видео не открыто"},
    "search_hint": {"en": "Search for something and click a result ✦", "ro": "Caută ceva și apasă pe rezultat ✦",
                    "ru": "Найдите что-нибудь и нажмите на результат ✦"},
    "preparing": {"en": "Preparing YukiTube…", "ro": "Pregătesc YukiTube…", "ru": "Готовлю YukiTube…"},
    "starting": {"en": "Starting YouTube…", "ro": "Pornesc YouTube…", "ru": "Запускаю YouTube…"},
    "first_start": {"en": "First start: this takes a few seconds", "ro": "Prima pornire: durează câteva secunde",
                    "ru": "Первый запуск: это займёт несколько секунд"},
    "one_moment": {"en": "One moment…", "ro": "O clipă…", "ru": "Минутку…"},
    "no_tab": {"en": "No YouTube tab connected", "ro": "Niciun tab YouTube conectat",
               "ru": "Нет подключённой вкладки YouTube"},
    "install_bridge_hint": {"en": "Install the YukiTube bridge (menu ⋮)", "ro": "Instalează puntea YukiTube (meniul ⋮)",
                            "ru": "Установите мост YukiTube (меню ⋮)"},
    "open_in_browser": {"en": "Open YouTube in the browser", "ro": "Deschide YouTube în browser",
                        "ru": "Откройте YouTube в браузере"},
    # settings
    "settings": {"en": "Settings", "ro": "Setări", "ru": "Настройки"},
    "settings_menu": {"en": "Settings…", "ro": "Setări…", "ru": "Настройки…"},
    "settings_language": {"en": "Language", "ro": "Limba", "ru": "Язык"},
    "settings_autostart": {"en": "Start YukiTube with the computer", "ro": "Pornește YukiTube odată cu calculatorul",
                           "ru": "Запускать YukiTube вместе с компьютером"},
    "settings_shortcut": {"en": "Shortcut on the desktop", "ro": "Scurtătură pe desktop",
                          "ru": "Ярлык на рабочем столе"},
    "settings_shortcut_all": {"en": "The installer put it there for all users; uninstalling YukiTube removes it.",
                              "ro": "A pus-o instalatorul, pentru toți utilizatorii; dispare la dezinstalare.",
                              "ru": "Его создал установщик для всех пользователей; он удаляется вместе с YukiTube."},
    "settings_recs": {"en": "Show recommendations", "ro": "Arată recomandările", "ru": "Показывать рекомендации"},
    "settings_updates": {"en": "Updates", "ro": "Actualizări", "ru": "Обновления"},
    "settings_auto_update": {"en": "Look for a new version at start", "ro": "Caută o versiune nouă la pornire",
                             "ru": "Искать новую версию при запуске"},
    "settings_check_now": {"en": "Check now", "ro": "Verifică acum", "ru": "Проверить сейчас"},
    "settings_update_now": {"en": "Update now", "ro": "Actualizează acum", "ru": "Обновить сейчас"},
    "settings_updating": {"en": "Updating…", "ro": "Se actualizează…", "ru": "Обновление…"},
    "settings_version": {"en": "Installed: {app} {v}", "ro": "Instalat: {app} {v}", "ru": "Установлено: {app} {v}"},
    "settings_close": {"en": "Close", "ro": "Închide", "ru": "Закрыть"},
    "settings_failed": {"en": "That did not work. Check that YukiTube can write to your user folders.",
                        "ro": "Nu a mers. Verifică dacă YukiTube poate scrie în folderele tale.",
                        "ru": "Не получилось. Проверьте, что YukiTube может записывать в ваши папки."},
    "check_updates": {"en": "Check for updates", "ro": "Caută actualizări", "ru": "Проверить обновления"},

    # updates
    "upd_checking": {"en": "Looking for a new version…", "ro": "Caut o versiune nouă…", "ru": "Ищу новую версию…"},
    "upd_none": {"en": "You have the latest version ({v}).", "ro": "Ai ultima versiune ({v}).",
                 "ru": "У вас последняя версия ({v})."},
    "upd_failed": {"en": "Could not look for updates: {err}", "ro": "Nu am putut căuta actualizări: {err}",
                   "ru": "Не удалось проверить обновления: {err}"},
    "upd_available": {"en": "✦ YukiTube {v} is out", "ro": "✦ A apărut YukiTube {v}", "ru": "✦ Вышел YukiTube {v}"},
    "upd_notify": {"en": "A new version, YukiTube {v}, is available. Download it from the player.",
                   "ro": "A apărut o versiune nouă, YukiTube {v}. O poți descărca din player.",
                   "ru": "Доступна новая версия YukiTube {v}. Её можно скачать в плеере."},
    "upd_download": {"en": "Download", "ro": "Descarcă", "ru": "Скачать"},
    "upd_later": {"en": "Later", "ro": "Mai târziu", "ru": "Позже"},
    "upd_downloading": {"en": "Downloading YukiTube {v}… {pct}%", "ro": "Descarc YukiTube {v}… {pct}%",
                        "ru": "Скачиваю YukiTube {v}… {pct}%"},
    "upd_cancel": {"en": "Cancel", "ro": "Anulează", "ru": "Отмена"},
    "upd_ready": {"en": "YukiTube {v} is downloaded", "ro": "YukiTube {v} e descărcat", "ru": "YukiTube {v} скачан"},
    "upd_ready_tip": {"en": "It is installed when YukiTube restarts, or at its next start.",
                      "ro": "Se instalează când repornești YukiTube, sau la următoarea pornire.",
                      "ru": "Он установится при перезапуске YukiTube или при следующем запуске."},
    "upd_retry_tip": {"en": "Last time it was not installed (no permission given?). Restart to try again.",
                      "ro": "Data trecută nu s-a instalat (nu s-a dat permisiunea?). Repornește ca să încerci din nou.",
                      "ru": "В прошлый раз установка не удалась (нет разрешения?). Перезапустите, чтобы повторить."},
    "upd_restart": {"en": "Restart now", "ro": "Repornește acum", "ru": "Перезапустить"},
    "upd_next_start": {"en": "At next start", "ro": "La următoarea pornire", "ru": "При следующем запуске"},
    "upd_dl_failed": {"en": "Download failed: {err}", "ro": "Descărcarea a eșuat: {err}",
                      "ru": "Загрузка не удалась: {err}"},
    "upd_retry": {"en": "Retry", "ro": "Reîncearcă", "ru": "Повторить"},
    "upd_open_page": {"en": "Open the page", "ro": "Deschide pagina", "ru": "Открыть страницу"},
    "upd_page_tip": {"en": "This copy of YukiTube cannot update itself; download the new version from GitHub.",
                     "ro": "Această copie YukiTube nu se poate actualiza singură; descarcă versiunea nouă de pe GitHub.",
                     "ru": "Эта копия YukiTube не обновляется сама; скачайте новую версию с GitHub."},
    "upd_restart_failed": {"en": "The update could not be started.", "ro": "Actualizarea nu a putut porni.",
                           "ru": "Не удалось запустить обновление."},

    # recommendations
    "recs_title": {"en": "MUSIC FOR YOU", "ro": "MUZICĂ PENTRU TINE", "ru": "МУЗЫКА ДЛЯ ВАС"},
    "recs_for_you": {"en": "from what you listened to lately · your Google account",
                     "ro": "după ce ai ascultat recent · contul tău Google",
                     "ru": "по тому, что вы недавно слушали · ваш аккаунт Google"},
    "recs_history": {"en": "mixes of what you play often", "ro": "mixuri după ce asculți des",
                     "ru": "миксы из того, что вы часто слушаете"},
    "recs_loading": {"en": "Looking for something you'll like…", "ro": "Caut ceva ce o să-ți placă…",
                     "ru": "Ищу то, что вам понравится…"},
    "recs_empty": {"en": "Play a few songs (or sign in with Google) and recommendations appear here.",
                   "ro": "Ascultă câteva melodii (sau conectează contul Google) și aici apar recomandări.",
                   "ru": "Послушайте несколько песен (или войдите в Google) — и здесь появятся рекомендации."},
    "recs_failed": {"en": "Recommendations could not be loaded.", "ro": "Recomandările nu s-au putut încărca.",
                    "ru": "Не удалось загрузить рекомендации."},
    "recs_more": {"en": "More music", "ro": "Altă muzică", "ru": "Другая музыка"},

    # the logo: music only / all of YouTube
    "feed_all": {"en": "ALL", "ro": "TOATE", "ru": "ВСЕ"},
    "feed_all_tip": {"en": "Your whole YouTube feed", "ro": "Tot feed-ul tău YouTube", "ru": "Вся ваша лента YouTube"},
    "feed_shorts": {"en": "SHORTS", "ro": "SHORTS", "ru": "SHORTS"},
    "feed_shorts_tip": {"en": "Shorts: short vertical videos", "ro": "Shorts: clipuri scurte, verticale",
                        "ru": "Shorts: короткие вертикальные видео"},
    "feed_live": {"en": "LIVE", "ro": "LIVE", "ru": "ЭФИР"},
    "feed_live_tip": {"en": "Live now", "ro": "În direct acum", "ru": "Сейчас в эфире"},
    "feed_title": {"en": "YOUTUBE FOR YOU", "ro": "YOUTUBE PENTRU TINE", "ru": "YOUTUBE ДЛЯ ВАС"},
    "feed_source": {"en": "your YouTube home page", "ro": "pagina ta principală YouTube",
                    "ru": "ваша главная страница YouTube"},
    "feed_more": {"en": "Load the feed again", "ro": "Reîncarcă feed-ul", "ru": "Обновить ленту"},
    "feed_loading_more": {"en": "Loading more videos…", "ro": "Încarc alte videoclipuri…",
                          "ru": "Загружаю ещё видео…"},
    "feed_end": {"en": "That's all for now.", "ro": "Asta e tot deocamdată.", "ru": "Пока это всё."},
    "feed_pick": {"en": "Pick a video from the feed below", "ro": "Alege un videoclip din feed-ul de mai jos",
                  "ru": "Выберите видео в ленте ниже"},
    "feed_related": {"en": "suggested next to what you play", "ro": "sugerate lângă ce asculți",
                     "ru": "рекомендации рядом с тем, что вы слушаете"},
    "feed_failed": {"en": "The YouTube feed could not be loaded.", "ro": "Feed-ul YouTube nu s-a putut încărca.",
                    "ru": "Не удалось загрузить ленту YouTube."},
    "logo_to_feed": {"en": "Music mode — click to see all of YouTube (your home feed)",
                     "ro": "Mod muzică — click ca să vezi tot YouTube-ul (feed-ul principal)",
                     "ru": "Режим музыки — щелчок: весь YouTube (главная лента)"},
    "logo_to_music": {"en": "YouTube feed — click to go back to music only",
                      "ro": "Feed YouTube — click ca să revii doar la muzică",
                      "ru": "Лента YouTube — щелчок: снова только музыка"},

    "lang_system": {"en": "System", "ro": "Sistem", "ru": "Системный"},
    "credit": {"en": "Made by eudunitrwe with the help of Claude Code",
               "ro": "Făcut de eudunitrwe cu ajutorul Claude Code",
               "ru": "Сделано eudunitrwe с помощью Claude Code"},

    # video quality
    "q_tip": {"en": "Video quality", "ro": "Calitatea video", "ru": "Качество видео"},
    "q_best": {"en": "Best", "ro": "Cea mai bună", "ru": "Наилучшее"},
    "q_best_tip": {"en": "The best quality the video has", "ro": "Cea mai bună calitate pe care o are videoclipul",
                   "ru": "Наилучшее качество, какое есть у видео"},
    "q_auto": {"en": "Auto", "ro": "Auto", "ru": "Авто"},
    "q_auto_tip": {"en": "Auto — matches the size of the picture", "ro": "Auto — după mărimea imaginii",
                   "ru": "Авто — по размеру картинки"},
}


def system_lang():
    try:
        from PySide6.QtCore import QLocale
        for name in QLocale.system().uiLanguages() or [QLocale.system().name()]:
            code = name.replace("_", "-").split("-")[0].lower()
            if code in LANGS:
                return code
    except Exception:
        pass
    return "en"


def set_lang(code):
    """code: one of LANGS, or "system" for the system's language."""
    global LANG, CHOICE
    CHOICE = code if code in LANGS else "system"
    LANG = code if code in LANGS else system_lang()


def T(key, **kw):
    entry = STRINGS[key]
    text = entry.get(LANG) or entry["en"]
    return text.format(**kw) if kw else text
