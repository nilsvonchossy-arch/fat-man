-- WezTerm-Konfiguration fuer Agententeams (Rollenbibliothek).
-- Wird von werkzeuge/team-start.ps1 mit --config-file geladen; aendert nichts an einer persoenlichen ~/.wezterm.lua.
-- Layout: oben 2 Fenster (Orchestrator | Taskmanager), unten alle weiteren Rollen gleich breit nebeneinander.
-- Die Fensterliste kommt als JSON-Datei, deren Pfad in der Umgebungsvariable AGENT_TEAM steht:
--   { "titel": "...", "projekt": "...", "worker_anzahl": 2,
--     "fenster": [ { "name": "orchestrator", "cwd": "C:\\...", "args": ["C:\\...\\claude.exe", ...] }, ... ],
--     "worker_dazu": { "cwd": "C:\\...", "args": [ ..., "{n}", ... ] } }
--
-- Extras:
--   Statusleiste oben rechts: aktive Rolle (in ihrer Farbe), Projekt, Uhrzeit.
--   Hinweis-Blinken: klingelt eine Rolle (BEL), blinkt ihr Fenster, Windows zeigt eine Meldung,
--     und links oben steht "wartet: <rolle>", bis du in dieses Fenster wechselst.
--   Tastenkuerzel: Strg+Shift+Pfeile Fenster wechseln, Strg+Shift+Z Fenster gross/klein,
--     Strg+Shift+N neues Worker-Fenster dazu (eigener Worktree).

local wezterm = require 'wezterm'
local mux = wezterm.mux
local act = wezterm.action
local config = wezterm.config_builder()

-- Farben im Stil "Lagebild": tiefes Nachtschwarz, warme helle Schrift, Pfirsich als Hauptakzent
local P = {
  grund = '#0b0d12', flaeche = '#151821', flaeche2 = '#1d212d', linie = '#262b38',
  text = '#f7f5f1', leise = '#b4bccc',
  pfirsich = '#ffb385', rot = '#ff8a95', gelb = '#ffcf63', gruen = '#92e8a0',
  blau = '#86beff', violett = '#bcaeff', tuerkis = '#72e0f0',
}

config.color_schemes = {
  ['Lagebild'] = {
    background = P.grund, foreground = P.text,
    cursor_bg = P.pfirsich, cursor_fg = P.grund, cursor_border = P.pfirsich,
    selection_bg = '#3a4260', selection_fg = P.text,
    scrollbar_thumb = P.linie, split = P.linie,
    ansi = { P.flaeche, P.rot, P.gruen, P.gelb, P.blau, P.violett, P.tuerkis, '#e6e3dc' },
    brights = { '#9aa3b8', '#ffa8b0', '#b0f0b9', '#ffdf8f', '#a8d0ff', '#d2c8ff', '#a0ecf6', '#ffffff' },
    visual_bell = '#3a2618',
    tab_bar = {
      background = P.grund,
      active_tab = { bg_color = P.flaeche2, fg_color = P.pfirsich, intensity = 'Bold' },
      inactive_tab = { bg_color = P.grund, fg_color = P.leise },
      inactive_tab_hover = { bg_color = P.flaeche, fg_color = P.text },
      new_tab = { bg_color = P.grund, fg_color = P.leise },
      new_tab_hover = { bg_color = P.flaeche, fg_color = P.text },
    },
  },
}
config.color_scheme = 'Lagebild'

-- JetBrains Mono ist in WezTerm eingebaut (inkl. Nerd-Font-Symbole), Ligaturen an
config.font = wezterm.font_with_fallback({ { family = 'JetBrains Mono', weight = 'Medium' }, 'Cascadia Code', 'Consolas' })
config.font_size = 10.5
config.line_height = 1.12
config.harfbuzz_features = { 'calt=1', 'liga=1', 'zero=1' }

-- Hintergrund: zuerst ein eigenes Bild (hintergrund-eigen.jpg/.png, abgedunkelt), sonst der erzeugte
-- Weltraum mit feinem Raster (erzeuge-hintergrund.ps1), sonst ein Verlauf.
local ordner = ((wezterm.config_file or ''):match('^(.*[\\/])') or '')
local function gibt_es(pfad)
  local f = io.open(pfad, 'rb')
  if f then f:close() return true end
  return false
end
local eigen = nil
for _, n in ipairs({ 'hintergrund-eigen.jpg', 'hintergrund-eigen.jpeg', 'hintergrund-eigen.png' }) do
  if not eigen and gibt_es(ordner .. n) then eigen = ordner .. n end
end
if eigen then
  config.background = {
    { source = { File = eigen }, width = 'Cover', height = 'Cover', horizontal_align = 'Center', vertical_align = 'Middle',
      hsb = { brightness = 0.22, saturation = 0.85 } },
    { source = { Color = P.grund }, width = '100%', height = '100%', opacity = 0.40 },
  }
elseif gibt_es(ordner .. 'hintergrund.png') then
  config.background = {
    { source = { File = ordner .. 'hintergrund.png' }, width = '100%', height = '100%', hsb = { brightness = 1.0 } },
    { source = { Color = P.grund }, width = '100%', height = '100%', opacity = 0.35 },
  }
else
  config.window_background_gradient = { orientation = 'Vertical', colors = { '#0e0f1c', P.grund } }
end

config.window_decorations = 'INTEGRATED_BUTTONS|RESIZE'
config.integrated_title_button_style = 'Windows'
config.use_fancy_tab_bar = false
config.tab_bar_at_bottom = false
config.show_new_tab_button_in_tab_bar = false
config.hide_tab_bar_if_only_one_tab = false
config.tab_max_width = 40
config.inactive_pane_hsb = { saturation = 0.85, brightness = 0.8 }
config.window_padding = { left = 16, right = 16, top = 12, bottom = 8 }
config.default_cursor_style = 'BlinkingBar'
config.cursor_blink_rate = 650
config.cursor_blink_ease_in = 'EaseOut'
config.cursor_blink_ease_out = 'EaseIn'
config.animation_fps = 60
config.max_fps = 120
config.default_prog = { 'powershell.exe', '-NoLogo' }
config.scrollback_lines = 20000
config.status_update_interval = 1000

-- Hinweis-Blinken statt Ton
config.audible_bell = 'Disabled'
config.visual_bell = {
  fade_in_function = 'EaseIn', fade_in_duration_ms = 120,
  fade_out_function = 'EaseOut', fade_out_duration_ms = 600,
}

-- Nerd-Font-Symbole (mit Ersatzzeichen, falls ein Name fehlt)
local function ico(n, ersatz)
  local ok, v = pcall(function() return wezterm.nerdfonts[n] end)
  if ok and v then return v end
  return ersatz or '*'
end
local I = {
  logo = ico('md_hexagon_multiple', '⬢'), uhr = ico('md_clock_outline', '◷'), ordner = ico('md_folder_outline', '▤'),
  glocke = ico('md_bell_ring', '!'), links = ico('ple_left_half_circle_thick', ''), rechts = ico('ple_right_half_circle_thick', ''),
  orchestrator = ico('md_sitemap', '◆'), taskmanager = ico('md_clipboard_list_outline', '▣'), worker = ico('md_hammer_wrench', '▶'),
  pruefer = ico('md_shield_check_outline', '◉'), tester = ico('md_test_tube', '▲'), integrator = ico('md_source_merge', '⬢'),
  improvement = ico('md_chart_timeline_variant_shimmer', '✦'), shell = ico('md_console', '>'),
}
local function symbol_fuer(name)
  name = (name or ''):lower()
  if name:find('^orchestrator') then return I.orchestrator end
  if name:find('^taskmanager') then return I.taskmanager end
  if name:find('^worker') or name:find('^developer') then return I.worker end
  if name:find('^pruefer') or name:find('^reviewer') then return I.pruefer end
  if name:find('^tester') then return I.tester end
  if name:find('^integrator') then return I.integrator end
  if name:find('^improvement') or name:find('^analyst') then return I.improvement end
  return I.shell
end

-- Rollenfarben (nach Namensanfang)
local function farbe_fuer(name)
  name = (name or ''):lower()
  if name:find('^orchestrator') then return P.pfirsich end
  if name:find('^taskmanager') then return P.violett end
  if name:find('^worker') or name:find('^developer') then return P.tuerkis end
  if name:find('^pruefer') or name:find('^reviewer') then return P.gelb end
  if name:find('^tester') then return P.gruen end
  if name:find('^integrator') then return P.blau end
  if name:find('^improvement') or name:find('^analyst') then return P.rot end
  return P.text
end

-- Zuordnung Fenster -> Rolle (ueberlebt ein Neuladen der Konfiguration)
local function G()
  local g = wezterm.GLOBAL
  if not g.rollen then g.rollen = {} end
  return g
end
-- wartende Fenster: einfache Lua-Tabelle (GLOBAL-Tabellen lassen sich nicht mit pairs durchlaufen)
local wartet = {}
local function merke(pane, name) G().rollen[tostring(pane:pane_id())] = name end
local function rolle_von(pane) return G().rollen[tostring(pane:pane_id())] end

local function lese_team()
  local pfad = os.getenv('AGENT_TEAM')
  if not pfad or pfad == '' then return nil end
  local f = io.open(pfad, 'r')
  if not f then return nil end
  local inhalt = f:read('*a')
  f:close()
  local ok, daten = pcall(wezterm.json_parse, inhalt)
  if not ok or type(daten) ~= 'table' or type(daten.fenster) ~= 'table' then return nil end
  return daten
end

-- Strg+Shift+N: neues Worker-Fenster rechts unten
local function neuer_worker(window, pane)
  local t = lese_team()
  if not t or type(t.worker_dazu) ~= 'table' then
    window:toast_notification('Agententeam', 'Dieses Fenster wurde nicht mit team-start.ps1 gestartet.', nil, 4000)
    return
  end
  local g = G()
  local n = (g.worker_zahl or t.worker_anzahl or 0) + 1
  local args = {}
  for _, a in ipairs(t.worker_dazu.args) do table.insert(args, (a:gsub('{n}', tostring(n)))) end
  local ziel = (g.letzte_unten and mux.get_pane(g.letzte_unten)) or pane
  local neu = ziel:split({ direction = 'Right', size = 0.5, cwd = t.worker_dazu.cwd, args = args })
  merke(neu, 'worker-' .. n)
  g.letzte_unten = neu:pane_id()
  g.worker_zahl = n
end

config.keys = {
  { key = 'LeftArrow', mods = 'CTRL|SHIFT', action = act.ActivatePaneDirection 'Left' },
  { key = 'RightArrow', mods = 'CTRL|SHIFT', action = act.ActivatePaneDirection 'Right' },
  { key = 'UpArrow', mods = 'CTRL|SHIFT', action = act.ActivatePaneDirection 'Up' },
  { key = 'DownArrow', mods = 'CTRL|SHIFT', action = act.ActivatePaneDirection 'Down' },
  { key = 'Z', mods = 'CTRL|SHIFT', action = act.TogglePaneZoomState },
  { key = 'N', mods = 'CTRL|SHIFT', action = wezterm.action_callback(neuer_worker) },
  -- Windows-gewohnt: Strg+V fuegt ein; Strg+C kopiert, wenn etwas markiert ist, sonst normales Strg+C (Abbrechen)
  { key = 'v', mods = 'CTRL', action = act.PasteFrom 'Clipboard' },
  { key = 'c', mods = 'CTRL', action = wezterm.action_callback(function(window, pane)
      local auswahl = window:get_selection_text_for_pane(pane)
      if auswahl and auswahl ~= '' then
        window:perform_action(act.CopyTo 'Clipboard', pane)
        window:perform_action(act.ClearSelection, pane)
      else
        window:perform_action(act.SendKey { key = 'c', mods = 'CTRL' }, pane)
      end
    end) },
}
-- Rechtsklick fuegt ein (wie in Windows Terminal)
config.mouse_bindings = {
  { event = { Down = { streak = 1, button = 'Right' } }, mods = 'NONE', action = act.PasteFrom 'Clipboard' },
}

-- Klingeln einer Rolle: Meldung + Merker, bis man in das Fenster wechselt
wezterm.on('bell', function(window, pane)
  local name = rolle_von(pane) or 'Fenster'
  wezterm.log_info('bell von ' .. name)
  local aktiv = window:active_pane()
  if aktiv and aktiv:pane_id() == pane:pane_id() then return end
  wartet[tostring(pane:pane_id())] = name
  window:toast_notification('Agententeam', name .. ' wartet auf dich', nil, 6000)
end)

-- Pillen-Segment fuer die Statusleiste: (halbrund) Text (halbrund)
local function pille(teile, bg, fg, text, fett)
  table.insert(teile, { Background = { Color = P.grund } })
  table.insert(teile, { Foreground = { Color = bg } })
  table.insert(teile, { Text = I.links })
  table.insert(teile, { Background = { Color = bg } })
  table.insert(teile, { Foreground = { Color = fg } })
  if fett then table.insert(teile, { Attribute = { Intensity = 'Bold' } }) end
  table.insert(teile, { Text = text })
  table.insert(teile, 'ResetAttributes')
  table.insert(teile, { Background = { Color = P.grund } })
  table.insert(teile, { Foreground = { Color = bg } })
  table.insert(teile, { Text = I.rechts .. ' ' })
end

-- Tab-Titel: schlicht, mit Logo
wezterm.on('format-tab-title', function(tab)
  local titel = tab.tab_title ~= '' and tab.tab_title or tab.active_pane.title
  local fg = tab.is_active and P.text or P.leise
  return {
    { Background = { Color = P.grund } },
    { Foreground = { Color = tab.is_active and P.pfirsich or P.leise } },
    { Text = '  ' .. I.logo .. ' ' },
    { Foreground = { Color = fg } },
    { Text = titel .. '  ' },
  }
end)

-- Statusleiste
wezterm.on('update-status', function(window, pane)
  local g = G()
  local id = tostring(pane:pane_id())
  if wartet[id] then wartet[id] = nil end

  local links = { { Background = { Color = P.grund } }, { Text = ' ' } }
  pille(links, P.flaeche2, P.pfirsich, ' ' .. I.logo .. ' AGENT·OS ', true)
  for _, name in pairs(wartet) do
    pille(links, P.pfirsich, P.grund, ' ' .. I.glocke .. ' ' .. name .. ' wartet ', true)
  end
  window:set_left_status(wezterm.format(links))

  local name = rolle_von(pane) or 'shell'
  local t = lese_team()
  local projekt = (t and t.projekt) or ''
  local rechts = {}
  pille(rechts, farbe_fuer(name), P.grund, ' ' .. symbol_fuer(name) .. ' ' .. name:upper() .. ' ', true)
  if projekt ~= '' then pille(rechts, P.flaeche2, P.text, ' ' .. I.ordner .. ' ' .. projekt .. ' ') end
  pille(rechts, P.flaeche2, P.leise, ' ' .. I.uhr .. ' ' .. wezterm.strftime('%H:%M:%S') .. ' ')
  window:set_right_status(wezterm.format(rechts))
end)

-- Aufbau des Teams beim Start
wezterm.on('gui-startup', function(cmd)
  local team = lese_team()
  if not team or #team.fenster == 0 then
    mux.spawn_window(cmd or {})
    return
  end
  local g = G()
  local f = team.fenster
  local tab, oben_links, window = mux.spawn_window({ cwd = f[1].cwd, args = f[1].args })
  merke(oben_links, f[1].name)
  tab:set_title(team.titel or 'Agententeam')
  window:gui_window():maximize()

  -- Erst teilen, wenn das Fenster maximiert ist; sonst werden die Breiten aus der kleinen Startgroesse berechnet
  wezterm.time.call_after(0.8, function() baue_rest(team, oben_links) end)
end)

function baue_rest(team, oben_links)
  local g = G()
  local f = team.fenster
  local unten = {}
  for i = 3, #f do table.insert(unten, f[i]) end

  -- zuerst die untere Reihe abspalten, dann oben teilen
  local unten_aktuell = nil
  if #unten > 0 then
    unten_aktuell = oben_links:split({ direction = 'Bottom', size = 0.5, cwd = unten[1].cwd, args = unten[1].args })
    merke(unten_aktuell, unten[1].name)
  end
  if f[2] then
    local rechts = oben_links:split({ direction = 'Right', size = 0.5, cwd = f[2].cwd, args = f[2].args })
    merke(rechts, f[2].name)
  end
  -- untere Reihe gleich breit: jeweils den rechten Rest weiter teilen
  local n = #unten
  for i = 2, n do
    local anteil = (n - i + 1) / (n - i + 2)
    unten_aktuell = unten_aktuell:split({ direction = 'Right', size = anteil, cwd = unten[i].cwd, args = unten[i].args })
    merke(unten_aktuell, unten[i].name)
  end
  if unten_aktuell then g.letzte_unten = unten_aktuell:pane_id() end
  g.worker_zahl = team.worker_anzahl or 0
  oben_links:activate()
end

return config
