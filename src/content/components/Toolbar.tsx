import {
  TranslateIcon, DisplayIcon, TimeIcon, ShortenIcon, ExtendIcon,
  AutoscrollIcon, FormatIcon, DownloadIcon, CopyIcon, SettingsIcon,
} from './icons';

export type ExportFormat = 'txt' | 'srt' | 'vtt';

interface ToolbarProps {
  showTimestamps: boolean;
  autoscroll: boolean;
  format: ExportFormat;
  onToggleTimestamps: () => void;
  onToggleAutoscroll: () => void;
  onCycleFormat: () => void;
  onDownload: () => void;
  onCopy: () => void;
  onTranslate: () => void;
  onToggleDisplay: () => void;
  onShorten: () => void;
  onExtend: () => void;
  onOpenSettings: () => void;
}

export default function Toolbar(props: ToolbarProps) {
  return (
    <div className="yt-tscr-toolbar">
      <button onClick={props.onTranslate} title="Translate"><TranslateIcon /><span>Translate</span></button>
      <button onClick={props.onToggleDisplay} title="Display"><DisplayIcon /><span>Display</span></button>
      <button onClick={props.onToggleTimestamps} className={props.showTimestamps ? 'active' : ''} title="Time"><TimeIcon /><span>Time</span></button>
      <button onClick={props.onShorten} title="Shorten"><ShortenIcon /><span>Shorten</span></button>
      <button onClick={props.onExtend} title="Extend"><ExtendIcon /><span>Extend</span></button>
      <button onClick={props.onToggleAutoscroll} className={props.autoscroll ? 'active' : ''} title="Autoscroll"><AutoscrollIcon /><span>Autoscroll</span></button>
      <button onClick={props.onCycleFormat} title="Format"><FormatIcon /><span>{props.format.toUpperCase()}</span></button>
      <button onClick={props.onDownload} title="Download"><DownloadIcon /><span>Download</span></button>
      <button onClick={props.onCopy} title="Copy"><CopyIcon /><span>Copy</span></button>
      <button onClick={props.onOpenSettings} title="Settings"><SettingsIcon /><span>Settings</span></button>
    </div>
  );
}
