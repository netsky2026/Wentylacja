# Chłodnia MQTT — zarządzanie 3 komorami (Fatek PLC)

## Problem statement
"aplikacja mqt do sterownik aplc fatek" → aplikacja mobilna do zarządzania 3 komorami chłodni.
Ekran główny: 3 komory z odczytami czujników temperatura / wilgotność / CO₂.
Dane szczegółowe i ustawienia w osobnej zakładce. Prosty, mobilny interfejs.

## User choices
- Broker: HiveMQ public (broker.hivemq.com:1883)
- Hardware: brak — symulowany sterownik Fatek (chłodnia)
- Język: PL + EN
- UI: mobilny, mało danych na głównym ekranie

## Architecture
Symulator chłodni (własny klient MQTT) ⇄ HiveMQ ⇄ FastAPI gateway ⇄ React (WS+HTTP).
- device_id: `chlodnia-01`, prefix `emgt-fatek-7f3a9c`
- Temat stanu `{prefix}/chlodnia-01/state`, komend `{prefix}/chlodnia-01/command`
- Mongo: `plc_states`, `plc_events`; WebSocket `/api/ws`

## Model komory
temp, setpoint, humidity, co2, on, cooling, compressor, defrost, door_open, alarm.
Termostat z histerezą, auto-chłodzenie, ręczne rozmrażanie, alarm gdy temp > nastawa+5°C.

## Komendy
- set_setpoint(chamber, °C), chamber_power(chamber, bool), defrost(chamber, bool)

## Implemented (2026-10-20)
- Backend: symulator 3 komór z czujnikami temp/wilgotność/CO₂, pełny round-trip MQTT (zweryfikowany)
- Frontend mobilny: zakładka Komory (3 karty: 3 czujniki + status + nastawa +/- + wł/wył + rozmroź), zakładka Dane (tabela surowa, symulator, ustawienia brokera, dziennik zdarzeń), przełącznik PL/EN, pasek połączenia
- Alarm wizualny na karcie komory + wpis w dzienniku

## Backlog
- P1: wykresy historii (temp/wilgotność/CO₂) w zakładce Dane
- P1: edytowalne nastawy progów alarmu / wilgotności
- P2: autoryzacja, broker TLS produkcyjny, powiadomienia push o alarmach

## 2026-06 Update (Piggery main screen)
- Main screen refactored to piggery: full-width chamber tiles (temp, humidity, CO2), curtains as windows with roller blinds (value = % closed, 100 = closed; backend sends % open, UI shows 100-open), chimney as circular gauge, heating indicator.
- Plant tile at bottom: power kW + kWh total, water l/min + m3 total.
- Removed cold-store leftovers (defrost/cooling/door). Simulator humidity/CO2 made mean-reverting.
- Next: Dane tab (history charts for new metrics, thresholds UI, push notifications), testing agent run.

## 2026-06 Update 2 (Navigation + Dane + Ustawienia)
- Bottom nav: Komory | Dane | Ustawienia; top chamber switch (Komora 1/2/3); each chamber has its own screen.
- Dane: plant tile (power/water), history charts (temp, humidity, CO2, curtains % closed + chimney, plant power/water), event log.
- Ustawienia: per-chamber setpoint +/-, alarm thresholds save, notifications, simulator, broker info.
- Backend: history stores curtains/chimney + plant history; alarm event fires on threshold change; command validation (chamber 0-2, numeric setpoint).
- Tested: iteration_2, iteration_3 (100%).
- Backlog: manual curtain/chimney control, daily consumption chart, CSV export.

## 2026-06 Update 3
- Manual ventilation: per-chamber AUTO/RĘCZNY (set_mode), sliders (set_vent; curtains in UI as % closed, protocol % open); simulator keeps `manual` targets.
- Daily usage 7 days (GET /api/usage/daily) bar charts; CSV export (GET /api/history/csv?chamber&hours, ';' + BOM, Europe/Warsaw time).
- Broker settings form (PUT /api/broker: host, port, user, password, TLS, prefix, device_id), saved in Mongo broker_config, reconnects gateway+simulator.
- Online window 10s. Tested iteration_4 (backend 42/42, frontend 100%).
- Backlog: PWA (add to home screen), encrypt broker password, CSV export of plant usage.

## 2026-06 Update 4 (PWA)
- Installable PWA "Marco Polo Wentylacja": manifest (standalone, id /), icons (green pig on dark bg) 192/512/maskable/apple-touch, sw.js (navigation network-first, cache mpw-v4; API/WS untouched), apple meta tags, safe-area padding, InstallCard in Ustawienia, logo in header.
- Tested iteration_5 (frontend 100%).
- Production TODO: real Fatek via Modbus→MQTT gateway, private broker with TLS, app login, SMS/e-mail alarms, deploy (stable URL), native store app via Deploy → "Add Mobile App".

## 2026-06 Update 5 (Security hardening after audit)
- JWT cookie auth (auth.py): bcrypt, access 15 min + refresh 30 d, token version revoked on password change, per-account lockout (5/15 min, TTL index), roles viewer/operator/admin, admin user management, password change. Admin seeded from .env.
- All /api data/control endpoints + WS require login; origin guard (Origin == FRONTEND_URL or Origin host == Host); CORS = FRONTEND_URL.
- Broker: SSRF block (host must resolve to public IP), password Fernet-encrypted (BROKER_SECRET).
- MQTT: only exact state topic, strict sanitize (exactly chambers 0..2, finite numbers); CSV cell escaping; events/history limits clamped.
- Tested iteration_6/7. Known accepted limits: lockout can be triggered on a known email (15-min DoS), DNS-rebinding TOCTOU on admin-only broker change, public HiveMQ broker unauthenticated until user sets a private broker.

## 2026-06 Update 6
- Alarm notifications (MOCKED delivery, provider TBD by user): admin recipients list (email/SMS) in Ustawienia, notify on alarm start, reminder every 30 min, end-of-alarm notice; state persisted (alarm_state); stored in alarm_notifications; test send.
- Action history: events carry meta.user; Dane event log shows user + filters (Wszystkie/Działania/Alarmy).
- Green accent theme (#34A56A).
- Tested iteration_8/9 (100%).
- Next: connect real e-mail/SMS provider (Resend/Twilio), deploy when user decides.

## 2026-06 Update 7 (Multi-tenant)
- Clients -> PLC devices (1..n per client) -> chambers (1..10 per device). Collections: clients, devices{device_id,client_id,name,chambers,simulated,mqtt_username,mqtt_password_enc}, device_thresholds, history/plant/events with device_id(+client_id).
- Topics {prefix}/{device_id}/state|command on one shared broker; per-device MQTT credentials generated (to configure on broker ACL + PLC gateway).
- Roles: superadmin (manages clients/devices/broker), client admin (own users + alarm recipients), operator, viewer. WS broadcasts filtered by client.
- Simulator per device (simulated flag). Legacy data migrated to client "Marco Polo"/device chlodnia-01.
- API now device-scoped: /api/devices, /api/devices/{id}/command|thresholds|history|history/csv|usage/daily, /api/events?device_id, /api/alarm-settings?client_id, /api/clients.

## 2026-06 Update 8 (Themes & client branding)
- 4 themes via CSS vars on html[data-theme]: green (default), light (sunlight), blue, amber. Effective = user.theme || client.theme || green.
- Client branding (superadmin, Fleet card → palette): display_name, default theme, logo (Emergent Object Storage, resized 256px PNG; GET /api/clients/{id}/logo auth-scoped). /api/branding, PUT /api/auth/preferences.
- Tested iteration_12/13. Note: storage has no delete API → replaced logos are orphaned (tiny).
- VPS note: object storage uses EMERGENT_LLM_KEY; on own VPS swap to local disk/S3.

## 2026-06 Update 9
- Overview tab (Przegląd) for users with >1 device: all controllers, alarms first, mini chamber cells; tap opens device.
- Client link /?klient=<slug>: public branding/logo/manifest endpoints (/api/public/*), login screen + PWA icon/name per client; slug editor in BrandEditor.
- VPS package /app/deploy: docker-compose (Caddy+backend+Mongo+Mosquitto dynsec), Dockerfiles, Caddyfile, mosquitto.conf.tpl, .env.example, DEPLOY_VPS.md (PL). Backend: MQTT_DYNSEC=1 auto-provisions per-device broker accounts/ACL; LOGO_DIR=local logo storage; MQTT_USER/MQTT_PASS env.
- Tested iteration_14 (backend 34/34, frontend 100%); deploy files statically reviewed only (not run). Production yarn build verified.
- Pending: Resend e-mail (needs API key).

## 2026-06 update
- Removed Emergent Object Storage dependency: logos always stored on local disk (LOGO_DIR env, required; preview: /app/backend/data/logos, VPS: docker volume /data/logos). Existing logo migrated.
- Real alarm delivery: backend/notify.py — e-mail via SMTP (SMTP_HOST/PORT/USERNAME/PASSWORD/FROM/USE_SSL), SMS via SMSAPI.pl (SMSAPI_TOKEN/SMSAPI_FROM). Keys optional; missing channel => status "not_configured". Per-notification status sent/failed/not_configured shown in UI. Docs in deploy/DEPLOY_VPS.md, keys in deploy/.env.example.
- Light theme contrast: --warn-text/--warn-bg/--warn-border vars; RĘCZNY badge as pill; alarm banner uses theme vars.
- Stale test_auth_security.py already absent.
## Backlog
- P1: User enters real SMTP/SMSAPI keys and tests delivery
- P2: SMSAPI delivery callbacks, per-client alarm sender name
- 2026-06: deploy/install.sh (one-command Ubuntu installer: docker, ufw, .env generation, DNS check, dynsec init w/ password arg, cert wait, ACL, backup cron), deploy/update.sh, deploy/INSTRUKCJA_PROSTA.md (layman guide: OVH VPS, domain, DNS A, GitHub token, SSH). Not executed end-to-end (no Docker in preview) — user to run on VPS.
- 2026-06: WelcomeScreen landing (/ for guests without brand_slug; ?klient= skips to login), login back button, GET /api/public/site + PUT /api/site (superadmin contact phone/email, SiteCard in Settings), hero /public/welcome.jpg
- 2026-06: Platform (site) logo upload (POST/DELETE /api/site/logo, GET /api/public/site/logo, /api/public/manifest; client manifest falls back to site logo), QR poster dialog per client (qrcode lib, QrDialog.jsx), welcome forces green theme. Tested iteration_15 (100%). User VPS IP 51.222.200.183 (OVH Beauharnois, Canada).
- 2026-06: QR poster now includes 4-step install instructions (PL/EN) for printing. User staying with Canada VPS.
- LEARNING: platform git does NOT commit frontend/yarn.lock -> copy kept at deploy/frontend-yarn-lock.txt (re-copy after any yarn add!). Backend prod deps: deploy/requirements.prod.txt
- 2026-06: PRODUCTION LIVE on user's OVH VPS (Canada) https://marcopolo-wentylacja.pl (IP 51.222.200.183), repo github.com/netsky2026/wentylacja, installed at /opt/wentylacja via deploy/install.sh. HTTPS + MQTT TLS 8883 verified (Let's Encrypt). Updates: Save to GitHub -> on VPS: cd /opt/wentylacja && sudo git pull && sudo bash deploy/update.sh
- 2026-06: auto client slug (unique_slug, migrate_slugs, unique partial index), QR button in client row (client-qr-<id>), install.sh broker ACL now idempotent+verified (fixes offline device after failed first install). Tested iteration_17.
- 2026-06: deploy/set-email.sh (interactive SMTP setup in .env + restart + test send). OVH mail SMTP: smtp.mail.ovh.net:465 SSL, user = full address.
- 2026-06: chamber rename (PUT /api/devices/{id}/chambers/{n}/name, admin+; ChamberNameEdit pencil on chamber screen + settings; names in tabs/history/CSV/alarms). Client list always migrates slugs; QR row button unconditional. Caddy no-cache for non-static. Tested iteration_18/19.
- 2026-06: header logout button (data-testid header-logout) next to PL/EN.
- 2026-06: 4 new themes red/teal/graphite/lightblue (CSS vars, THEMES, THEME_RX in server+auth, THEME_BG). Red theme: primary #EF5B66, alarm accent #FFB020. Tested iteration_20.
- 2026-06: theme 'forest' = Świeża trawa (dark bg #050F07 per user, deep green cards #0E3D18, lime primary #E2FF7A).
- 2026-06: theme 'sun' = Słoneczny żółty (dark bg, golden cards #3A2F06, yellow primary #FFD60A).
- 2026-06: themes 'grass' (green app column, dark sides) and 'sun' (yellow app column, dark cards, scoped --text dark outside panels). --app-bg/--status vars; meta theme-color uses --status.
- 2026-06: theme 'orange' (orange app column, dark brown cards, same scoping as sun).
- 2026-06: chamber_power removed (API 422, UI button gone); big AUTO/RĘCZNY toggle + 'Powrót do AUTO o 00:00'; midnight_auto task (Europe/Warsaw, DST-safe) + POST /api/admin/auto-reset (superadmin); grass theme dark text outside panels. Tested iteration_22.
- 2026-06: per-farm auto-return time (clients.auto_return, GET/PUT /api/auto-return, minute ticker), AutoReturnCard. Tested iteration_23.
- 2026-06: per-chamber water meters (water_total_l/water_lpm optional in state), meter_daily (Warsaw day, $inc deltas from meter_last), cycles collection (start/end/animals/started_by/ended_by, operator+, event log with email), GET usage/range + xlsx (openpyxl), CycleCard on chamber screen, UsageRangeCard in Dane.
- 2026-06: water per head in cycles (+% vs avg previous), history export Excel default (/history/xlsx) or CSV, usage range CSV option, monthly e-mail report with xlsx attachments to farm admins (1st day 06:00 Warsaw, monthly_reports dedupe, clients.monthly_report toggle, POST /api/monthly-report/send), MonthlyReportCard.
- 2026-06: cycle history export GET /devices/{id}/cycles/export?fmt=xlsx|csv&chamber= (buttons in Historia chowów).
- 2026-06: main login (no brand slug) shows larger site logo + contact panel (data-testid login-contact) from site settings.
- 2026-06: welcome page: large hero logo (site logo) + glass contact card under ZALOGUJ (welcome-contact-card).

## 2026-06 Logo Marco-Polo
- Swinka zastapiona logo GRUPA MARCO-POLO (bez tla) na ekranie powitalnym i logowania; ikony PWA/favicon wygenerowane z logo (ciemne tlo).
- Strona glowna (wlasciciela): kontakt rozszerzony o adres i strone www (pola w Ustawienia -> karta Strona, superadmin). Login klientow bez zmian (tylko tel/email).
- Formularz kontaktowy na stronie glownej (POST /api/public/contact, honeypot, limit 3/IP/h + 30/h globalnie) -> e-mail z karty Strona.
- Logo klienta (fallback Marco-Polo, backend/assets/marco-polo.png) w naglowku wszystkich eksportow Excel oraz inline w mailu raportu miesiecznego (HTML).
- Backlog: SMS SMSAPI.pl (P1), refaktor server.py (P2).
- Stawki za media (zl/kWh, zl/m3) per klient (GET/PUT /api/rates); koszt rzutu per komora: prad dzienny dzielony po rowno na komory z trwajacym rzutem; koszty w CycleCard, eksporcie chowow, raporcie zakresu/miesiecznym (Excel + tresc maila).
- Dodano /app/DLA_PROGRAMISTY.md – dokumentacja techniczna dla programisty (stos, uruchomienie, env, MQTT, baza, endpointy, wdrozenie, backup, backlog).
- Dane kontaktowe klienta (clients.contact: phone/email/www/adres) edytowane przez superadmina w edytorze brandingu klienta; widoczne na ekranie logowania klienta (?klient=slug).
- Admin klienta edytuje dane kontaktowe (GET/PUT /api/client-contact, karta ClientContactCard; superadmin – ta sama karta po wybraniu sterownika klienta; usunieto duplikat z FleetCard).
- Wykres kosztu na sztuke kolejnych rzutow (CycleCostChart w historii chowow), najtanszy zakonczony wyrozniony, trwajacy jasniejszy.
- Porownanie komor (GET /api/devices/{id}/cycles/compare; karta ChamberCompareCard w zakladce Dane; arkusz "Porownanie komor" w Excelu chowow): sredni koszt/szt. z zakonczonych rzutow, najlepsza komora wyrozniona.
- Porownanie ferm dla superadmina (GET /api/farms/compare, /xlsx; FarmCompareCard w Dane): koszt/woda/prad na sztuke.
- Poprawki z audytu bezpieczenstwa: neutralizacja formul w CSV/XLSX (csv_cell, data_type s), CR/LF w imieniu formularza kontaktowego.
- Instrukcja dla technika PLC: deploy/INSTRUKCJA_TECHNIK_PLC.md + PDF (/instrukcja-plc.pdf, stary link /specyfikacja-plc.pdf = ta sama tresc). Dane dostepowe sterownika pokazuja publiczny broker (PLC_BROKER_HOST/PORT w docker-compose).
- Podglad MQTT (superadmin, GET /api/devices/{id}/mqtt-debug, MqttDebugPanel w FleetCard): ostatnia surowa wiadomosc + powod odrzucenia (state_error) + ostatnie polecenie (w pamieci).
- Sesje: sid w JWT, wylogowanie uniewaznia sesje (revoked_sessions TTL), POST /api/auth/logout-all (tv+1), odblokowanie kont (GET /api/users locked, POST /api/users/{id}/unlock).
- Ping z potwierdzeniem ack (POST /api/devices/{id}/ping, przycisk w Podgladzie MQTT; symulator potwierdza), specyfikacja PLC zaktualizowana.
- conn_monitor: zdarzenia offline/online, alarm po offline_min (alarm_settings, domyslnie 5) do odbiorcow klienta + ADMIN_EMAIL, wiadomosc o przywroceniu.
- PDF dla technika per sterownik (GET /api/devices/{id}/techsheet.pdf, superadmin, bez hasla; przycisk w FleetCard), reportlab + DejaVu.
- Obsluga natywnego formatu Fatek MQTT {"d":{tag:[...]}} (backend/fatek.py): tagi = nazwy pol (+_x10/_x100/_x1000), tablice per komora, laczenie czesciowych wiadomosci (TTL 60 s), czyszczenie przy usunieciu sterownika. Instrukcja PLC pkt 4a.
- Odczyt MQTT: usuwanie bajtow NUL/bialych znakow przed JSON (wypelnienie ASCII Fateka), polskie powody bledow JSON z pozycja i koncowka wiadomosci (json_error_pl).
- to_flag(): on/heating/mode z PLC akceptuja true/false, 0/1, "0"/"1", auto/manual; podpowiedz w UI gdy komora on=0 (przelacznik trybu zablokowany).

## 2026-06 – Panel MQTT: wysyłanie własnych wiadomości (superadmin)
- POST /api/devices/{id}/mqtt-send (walidacja JSON, temat domyślnie = command_topic, blokada tematów $/#/+), GET /api/devices/{id}/mqtt-sent (ostatnie 20, kolekcja mqtt_sent)
- MqttSendBox.jsx w MqttDebugPanel: pole tematu, JSON, potwierdzenie, historia z ponownym wysłaniem
- Technik: Fatek oczekuje wartości integer (np. setpoint_x10 = 220). Format komend sterowania nadal do ustalenia (BLOCKED).
- Globalne przeliczanie wartości ze sterowników (PlcScaleCard, GET/PUT /api/plc-scale, db.settings plc_scale). Domyślnie temp i setpoint ÷10. Tylko prawdziwe sterowniki (nie symulatory, nie format Fatek "d"). Komendy set_setpoint/set_vent mnożone i zaokrąglane do integer.
- Przenoszenie sterownika do innej fermy (PATCH /api/devices/{id} {client_id}; FleetCard select „Przenieś do fermy…”), zdarzenia sterownika przenoszone razem z nim.
- Dostęp do ferm per użytkownik (users.client_ids; AccessCard dla superadmina; brak fermy = nic nie widzi; PUT /api/users/{id}/access). Iteracja 37: backend 100%, poprawiony branding dla wielu ferm, porównanie zaznaczeń niezależne od kolejności.
- Kurtyny: wszędzie % OTWARCIA (wizualizacja, suwaki, wykresy, Excel/CSV, dziennik); kurtyna w wizualizacji zamyka się od dołu do góry.
- Odwracanie kierunku kurtyn/komina (PLC_INVERT w settings.plc_scale.invert; domyślnie komin odwrócony: PLC 0 = otwarty). Odczyt 100−v, komendy odwracane z powrotem.
- Kurtyny też domyślnie odwrócone (PLC wysyła % zamknięcia: 82 → 18% otwarcia).
- Przycisk „Wyczyść dane (start od zera)” przy sterowniku: POST /api/devices/{id}/reset-data (historia, zużycie, zdarzenia, cykle, alarmy, wysłane MQTT; ustawienia zostają). Potwierdzenie + wpisanie USUN.
- Prąd chlewni: karta PlantPowerCard (zakres data+godzina od–do, domyślnie 24 h; kWh, koszt, średnia/maks. moc; Excel) – GET /api/devices/{id}/power, /power/xlsx. kWh z licznika power_kwh (delty) lub całkowanie power_kw.
- Eksport danych komory: zakres od–do / 24h / 7d / 30d / wybrany chów (start,end,cycle_id); Excel ma 2. arkusz „Prąd chlewni”; kolumny wody komory (historia zapisuje teraz water_lpm, water_total_l, plant power_kwh).
- Cykl: „Prąd na komorę” = licznik chlewni dzielony na zajęte komory + kWh/szt.
- Excel: arkusz „Podział na komory” (woda per komora, prąd: udział na komory z chowem; dla >2 dni liczony dziennie jak w karcie cyklu, zgodny z kartą chowu). Długie zakresy próbkowane (5/30 min).
- Pobieranie plików w aplikacji (DownloadLink: blob / udostępnianie w PWA z fallbackiem) – nie wychodzi z aplikacji na telefonie.
- Karta „Prąd chlewni” (aktualna moc + licznik) nad belką komór w zakładkach Komory i Dane.
- Deploy: update.sh restartuje Mosquitto tylko przy zmianie jego konfiguracji; cotygodniowy cron używa refresh-cert.sh (kopiuje cert + SIGHUP, bez rozłączania PLC); update.sh sam podmienia stary wpis crona.
- TimeRange: osobne pola daty i godziny (zamiast datetime-local, który nie działał na niektórych urządzeniach).
- Wygląd „Panel HMI” (domyślny, przełącznik Klasyczny/Panel HMI w Ustawieniach, localStorage): HmiTopBar (pogoda z PLC out_temp/rain_mm/wind_ms, prąd, alarmy, zegar), HmiChamberCard (AUTO/RĘCZNY z potwierdzeniem, temp, CO₂, wilgotność, paski kurtyn/komina, Szczegóły), komputer: wszystkie komory obok siebie, telefon: wybór z belki. Nowy motyw „slate”. Iteracja 40: frontend 100%.
- Zakładka Alarmy (aktywne + historia 30 dni, filtr komora/rodzaj, Potwierdź; kolekcja alarms; GET /api/alarms, POST /api/alarms/{id}/ack, rodzaje temp/co2/offline). Sezon na belce HMI: plant.season z PLC (0/1/2) ma pierwszeństwo, inaczej ręcznie (PUT /api/devices/{id}/season, operator+).
- Progi alarmów: dodano temp. min. i wilgotność maks. (opcjonalne, puste = wyłączone); rodzaj alarmu „humidity”; walidacja min < maks.
- Przełącznik wyglądu (Panel HMI / Klasyczny) także na stronie Komory (LayoutSwitch).
- Raport alarmów Excel (GET /api/alarms/xlsx, alarmy nachodzące na okres), kopiowanie progów na wszystkie komory (POST /devices/{id}/thresholds-copy/{ch}, najpierw zapis), eskalacja SMS (GET/PUT /api/alarm-escalation; lista kolejności, opóźnienie 5–60 min, osobny token SMSAPI per ferma szyfrowany; bez tokenu MOCKED – wpis w dzienniku; liczone od ostatniej eskalacji, tylko alarmy po włączeniu).
- HMI wszędzie: szeroki układ na wszystkich zakładkach, przełącznik HMI/Klas. w nagłówku (stała pozycja), szczegóły komory w stylu HMI (komputer: kafle + paski z 0/−5/suwak/+5/100; telefon: karta komory + sterowanie), siatka kart wg liczby komór.
- 2026-12-09: Potwierdzanie alarmu z SMS-a: każdy SMS eskalacji ma link FRONTEND_URL/?ack=<token> (osobny token na SMS, ukryty w API alarmów); publiczne GET/POST /api/public/ack/{token}; ekran SmsAckScreen z przyciskiem „Potwierdzam alarm” (ack_by = "SMS <numer>", wpis w dzienniku). Test sterowania ręcznego w podglądzie (urządzenie symulowane): set_mode manual + set_vent curtain_right 30 → dla prawdziwego PLC wysyłane jako 70 (% zamknięcia).
- 2026-12-09: Link potwierdzenia w e-mailach alarmowych: send_alarm(..., ack_query) dla nowych alarmów i przypomnień generuje token per odbiorca e-mail (alarms.ack_tokens), e-mail HTML z zielonym przyciskiem „Potwierdzam alarm” + link w treści tekstowej; jeden link potwierdza wszystkie otwarte alarmy komory z tego powiadomienia (ack_by = "e-mail <adres>").
- 2026-12-09: Szczegóły komory HMI na komputerze: po lewej ta sama karta komory co na ekranie głównym (AUTO/RĘCZNY, temp, CO₂, wilg., paski), po prawej sterowanie kurtynami/kominem, pod spodem chów.
- 2026-12-09: HMI: nastawy ręczne (0/−5/suwak/+5/100) pokazują się w karcie komory po przełączeniu na RĘCZNY (ekran główny i szczegóły, HmiVentRow.jsx); szczegóły = sama karta komory (szer. maks. 440 px) + chów pod spodem, bez osobnego panelu sterowania.
- 2026-12-09: Szczegóły komory HMI na komputerze = karta komory 1:1 rozciągnięta na całą szerokość (jedna kolumna), nastawy ręczne w karcie pod paskami, chów pod kartą (wybór użytkownika).
- 2026-12-09: Szczegóły komory HMI (komputer): karta powiększona (klasa .hmi-card-big, zmienna --k=1.9 skalująca czcionki, większe paski, przyciski i odstępy) zamiast samego rozciągnięcia; ekran główny bez zmian.
- 2026-12-09: HMI szczegóły: zakładki komór + Poprzednia/Następna (na telefonie same strzałki); widoki Ustawienia/Dane/Alarmy/Przegląd w HMI na komputerze powiększone (zoom 1.3, .hmi-zoom); kliknięcie w dowolne miejsce karty komory otwiera szczegóły (oprócz AUTO/RĘCZNY i nastaw ręcznych); po wejściu przewinięcie na górę; suwak wysyła też po klawiaturze. Test iteration_44: frontend 100%.
- 2026-12-09: Polski format dat w zakresach (TimeRange/PlDate: pole DD.MM.RRRR + przycisk kalendarza + GG:MM 24 h; także zakres zużycia i data wstawienia chowu). Wykres 24 h temperatury i CO₂ pod kartą w szczegółach (GET /api/devices/{id}/trend?chamber=&hours=24, kubełki 10 min, HmiTrend.jsx, odświeżanie 5 min). Progi alarmowe: przełącznik Aktywny/Wyłączony dla każdego parametru (pole `off` w progach; wyłączony parametr nie generuje alarmu, kopiowanie progów przenosi też `off`).
