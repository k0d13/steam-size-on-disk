local log = require("log")
local millennium = require("millennium")

-- Loaded for the `---@ffi` functions it defines, which is all the frontend calls.
require("sizes")

-- Measured sizes are cached in the frontend's localStorage rather than here, so
-- a revisited library page can render instantly without waiting on the backend

local function on_load()
  millennium.ready()
  log.info("Backend loaded")
end

return {
  on_load = on_load,
  patches = {
    -- Steam's UI is split into hashed `chunk~<hash>.js` files, so the hash can't be named
    -- and `find` is what picks out the right one. Class names are minified too, so the
    -- patches anchor on the shape of the code around them instead.

    -- Adds the size to the library stats bar, before achievements (the stat passed
    -- `onSeek`), which render late and would otherwise push it along
    {
      file = [[chunk~[0-9a-f]+\.js]],
      find = [=[\{timeLeftMin:[\w$]+\}\),\(0,[\w$]+\.jsx\)\([\w$]+,\{\.\.\.this\.props,onSeek:this\.props\.onSeek\}\)]=],
      transforms = {
        {
          match = [[\(0,([\w$]+)\.jsx\)\(([\w$]+),\{\.\.\.this\.props,onSeek:]],
          replace = [[(0,\1.jsx)(#{{self}}?.statsBar?.SizeOnDisk||(()=>null),{...this.props}),(0,\1.jsx)(\2,{...this.props,onSeek:]],
        },
      },
    },
    -- Adds an Installed Files page to non-Steam apps' properties (the app type
    -- 1073741824), before Compatibility, which follows Shortcut. Anchored on Compatibility
    -- as another plugin may already have rewritten the Shortcut page's push.
    {
      file = [[chunk~[0-9a-f]+\.js]],
      find = [=[\.app_type===1073741824\?\([\w$]+\.push\([\s\S]{0,4000}?,[\w$]+\(\)&&[\w$]+\.push\(\{title:[\w$]+\(`#AppProperties_CompatibilityPage`\),route:[^,]+,link:[\w$]+\.AppProperties\.Compatibility\([\w$]+\)]=],
      transforms = {
        {
          match = [=[(\.app_type===1073741824\?\([\w$]+\.push\([\s\S]{0,4000}?),(([\w$]+)\(\)&&([\w$]+)\.push\(\{title:[\w$]+\(`#AppProperties_CompatibilityPage`\),route:[^,]+,link:[\w$]+\.AppProperties\.Compatibility\(([\w$]+)\))]=],
          replace = [[\1,#{{self}}?.appProperties?.addInstalledFilesPage?.(\4,\5),\2]],
        },
      },
    },
  },
}
