-- WezTerm-Konfiguration fuer Agententeams (Rollenbibliothek).
-- Wird von werkzeuge/team-start.ps1 mit --config-file geladen; aendert nichts an einer persoenlichen ~/.wezterm.lua.
-- Layout: oben 2 Fenster (Orchestrator | Taskmanager), unten alle weiteren Rollen gleich breit nebeneinander.
-- Die Fensterliste kommt als JSON-Datei, deren Pfad in der Umgebungsvariable AGENT_TEAM steht:
--   { "titel": "...", "fenster": [ { "name": "orchestrator", "cwd": "C:\\...", "args": ["C:\\...\\claude.exe", "--agent", ...] }, ... ] }

local wezterm = require 'wezterm'
local mux = wezterm.mux
local config = wezterm.config_builder()

-- Aussehen
config.color_scheme = 'Tokyo Night'
config.font = wezterm.font_with_fallback({ 'JetBrains Mono', 'Cascadia Code', 'Consolas' })
config.font_size = 10.5
config.window_background_opacity = 0.94
config.win32_system_backdrop = 'Acrylic'
config.window_decorations = 'INTEGRATED_BUTTONS|RESIZE'
config.use_fancy_tab_bar = true
config.hide_tab_bar_if_only_one_tab = false
config.inactive_pane_hsb = { saturation = 0.8, brightness = 0.7 }
config.window_padding = { left = 6, right = 6, top = 4, bottom = 4 }
config.default_prog = { 'powershell.exe', '-NoLogo' }
config.scrollback_lines = 20000

-- Tastenkuerzel: Strg+Shift+Pfeile wechseln das Fenster, Strg+Shift+Z vergroessert/verkleinert das aktive Fenster
config.keys = {
  { key = 'LeftArrow', mods = 'CTRL|SHIFT', action = wezterm.action.ActivatePaneDirection 'Left' },
  { key = 'RightArrow', mods = 'CTRL|SHIFT', action = wezterm.action.ActivatePaneDirection 'Right' },
  { key = 'UpArrow', mods = 'CTRL|SHIFT', action = wezterm.action.ActivatePaneDirection 'Up' },
  { key = 'DownArrow', mods = 'CTRL|SHIFT', action = wezterm.action.ActivatePaneDirection 'Down' },
  { key = 'Z', mods = 'CTRL|SHIFT', action = wezterm.action.TogglePaneZoomState },
}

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

wezterm.on('gui-startup', function(cmd)
  local team = lese_team()
  if not team or #team.fenster == 0 then
    mux.spawn_window(cmd or {})
    return
  end
  local f = team.fenster
  local tab, oben_links, window = mux.spawn_window({ cwd = f[1].cwd, args = f[1].args })
  tab:set_title(team.titel or 'Agententeam')
  window:gui_window():maximize()

  local unten = {}
  for i = 3, #f do table.insert(unten, f[i]) end

  -- zuerst die untere Reihe abspalten, dann oben teilen
  local unten_aktuell = nil
  if #unten > 0 then
    unten_aktuell = oben_links:split({ direction = 'Bottom', size = 0.5, cwd = unten[1].cwd, args = unten[1].args })
  end
  if f[2] then
    oben_links:split({ direction = 'Right', size = 0.5, cwd = f[2].cwd, args = f[2].args })
  end
  -- untere Reihe gleich breit: jeweils den rechten Rest weiter teilen
  local n = #unten
  for i = 2, n do
    local anteil = (n - i + 1) / (n - i + 2)
    unten_aktuell = unten_aktuell:split({ direction = 'Right', size = anteil, cwd = unten[i].cwd, args = unten[i].args })
  end
end)

return config
