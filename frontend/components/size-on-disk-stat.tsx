import {
  EAppType,
  findModuleDetailsByExport,
  findModuleExport,
  IconsModule,
  playSectionClasses,
} from "millennium";
import type { AppSize } from "../app-sizes";
import { openAppFolder } from "../open-app-folder";
import { getSetting } from "../settings";

/** Whether a function's source has `text` as a string literal, as minifiers quote with `"`, `'` or a backtick. */
const hasString = (source: string, text: string) => new RegExp("[\"'`]" + text + "[\"'`]").test(source);

// Older Steam builds inline the "Tera" prefix, newer ones move it into a helper
export const formatBytes: (bytes: number, decimals: number) => string =
  findModuleExport((e) => {
    const s = e?.toString?.();
    return s && hasString(s, "bytes") && hasString(s, "_PerSecond");
  }) ?? findModuleExport((e) => e?.toString?.() && hasString(e.toString(), "Tera"));
const localize = findModuleExport((e) =>
  e?.toString?.()?.match(/\.LocalizeString\([a-zA-Z_$][\w$]*\)/),
);
const Tooltip = findModuleDetailsByExport((m) => {
  const s = m?.toString?.();
  return (
    s?.includes("divProps") &&
    s.includes("tooltipProps") &&
    s.includes("toolTipContent") &&
    s.includes("tool-tip-source")
  );
})?.[1];
const getNavigator = findModuleExport((e) =>
  e?.toString?.()?.includes("No global navigator context found!"),
);

// Steam keys its app type strings by the EAppType value in hex, DLC's being _20
const APPLICATION_LABEL = `#AppType_Singular_${EAppType.Application.toString(16)}`;

/** One line of the tooltip's breakdown, left out when it's zero. */
function SizeBreakdownLine({ label, bytes }: { label: string; bytes: number }) {
  if (bytes <= 0) return null;
  return (
    <>
      <br />
      {localize(label)}: {formatBytes(bytes, 2)}
    </>
  );
}

export function SizeOnDiskStat({ size }: { size: AppSize }) {
  const { appId, totalSize, dlcSize, workshopSize, shaderSize } = size;

  // The only "Size on Disk" translation is for sorting, which only reads right in
  // English, so other languages get the plainer "Size" instead
  const sizeOnDiskLabel = localize("#Library_SortBySizeOnDisk");
  // Steam's plain string localiser and its React one both match the finder, so the
  // label is either the string itself or a fragment holding it
  const sizeOnDiskText =
    typeof sizeOnDiskLabel === "string" ? sizeOnDiskLabel : sizeOnDiskLabel?.props?.children;
  const label =
    sizeOnDiskText === "Size on Disk" ? sizeOnDiskLabel : localize("#ContentManagement_AppSize");
  const total = formatBytes(totalSize, 2);
  const navigator = getNavigator();

  const toolTipContent = (
    <>
      {localize(
        "#AppProperties_LocalFilesSizeOnDrive",
        total,
        // Non-Steam apps have no install folder to name, so their own folder
        // path is all there is to point at
        size.folderLabel && size.driveName
          ? `${size.folderLabel} (${size.driveName})`
          : size.folderPath,
      )}
      <br />
      <span style={{ textTransform: "capitalize" }}>{localize(APPLICATION_LABEL)}</span>:{" "}
      {formatBytes(totalSize - dlcSize - workshopSize - shaderSize, 2)}
      <SizeBreakdownLine label="#ContentManagement_UsedByDLC" bytes={dlcSize} />
      <SizeBreakdownLine label="#ContentManagement_UsedByWorkshop" bytes={workshopSize} />
      <SizeBreakdownLine label="#ContentManagement_UsedByShaders" bytes={shaderSize} />
    </>
  );

  return (
    <Tooltip toolTipContent={toolTipContent}>
      <div
        onClick={async () => {
          // Falls back to the properties when the folder can't be worked out
          if (getSetting("openFolderOnClick", false) && (await openAppFolder(size))) return;
          navigator?.AppProperties(appId, "localfiles");
        }}
        className={`${playSectionClasses.GameStat} Panel`}
        style={{ cursor: "pointer" }}
      >
        <div className={playSectionClasses.GameStatIcon}>
          {/* Borrows the cloud icon's colour, since the drive icon is filled with currentColor */}
          <IconsModule.HardDrive
            width="24"
            height="24"
            className={playSectionClasses.CloudIconSVG}
            style={{ color: "rgb(var(--white50))", fill: "currentColor", flexShrink: 0 }}
          />
        </div>
        <div className={playSectionClasses.GameStatRight}>
          <div className={playSectionClasses.PlayBarLabel}>{label}</div>
          <div
            className={playSectionClasses.PlayBarDetailLabel}
          >
            {total}
          </div>
        </div>
      </div>
    </Tooltip>
  );
}
