import { Button } from '@/components/ui/button';
import Editor, { useMonaco } from '@monaco-editor/react';
import { Globe, Menu } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import schema from '../assets/schema.json';
import {
  publishLiveConfig,
  resetToDefaultConfig,
  setConfig,
  useQRScoutState,
} from '../store/store';
import { getColumns } from '../util/columns';
import { Config, configSchema } from './inputs/BaseInputProps';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Input } from './ui/input';

function download(filename: string, text: string) {
  const element = document.createElement('a');
  element.setAttribute(
    'href',
    'data:text/plain;charset=utf-8,' + encodeURIComponent(text),
  );
  element.setAttribute('download', filename);
  element.style.display = 'none';
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
}

function downloadConfig(formData: Config) {
  download('QRScout_config.json', JSON.stringify(formData, null, 2));
}

type ConfigEditorProps = {
  onSave: () => void;
};

export default function ConfigEditor(props: ConfigEditorProps) {
  const monaco = useMonaco();
  const config = useQRScoutState(state => state.formData);
  const [currentConfigText, setCurrentConfigText] = useState<string>(() =>
    JSON.stringify(config, null, 2),
  );
  const [errorCount, setErrorCount] = useState<number>(0);
  const [warnCount, setWarnCount] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [adminPin, setAdminPin] = useState<string>(
    () => sessionStorage.getItem('qrscout_admin_pin') ?? '',
  );

  useEffect(() => {
    setCurrentConfigText(JSON.stringify(config, null, 2));
  }, [config]);

  useEffect(() => {
    monaco?.json?.jsonDefaults?.setDiagnosticsOptions({
      validate: true,
      schemas: [
        {
          uri: new URL('schema.json', document.baseURI).href,
          fileMatch: ['*'],
          schema,
        },
      ],
    });
  }, [monaco]);

  function saveLocalOnly() {
    if (
      warnCount > 0 &&
      !window.confirm(
        `Config has ${warnCount} warnings. Invalid fields will be discarded. Save locally anyway?`,
      )
    )
      return;

    const result = setConfig(currentConfigText);
    if (!result.success) {
      setError(result.error.message);
      return;
    }
    setError(null);
    props.onSave();
  }

  async function saveLiveForEveryone() {
    if (!adminPin.trim()) {
      setError('Enter the team Admin PIN to save live for everyone.');
      return;
    }
    if (
      warnCount > 0 &&
      !window.confirm(
        `Config has ${warnCount} warnings. Invalid fields will be discarded. Publish live anyway?`,
      )
    )
      return;

    try {
      const parsed = configSchema.safeParse(JSON.parse(currentConfigText));
      if (parsed.success) {
        const oldCols = getColumns(config)
          .map(c => c.code)
          .join('\t');
        const newCols = getColumns(parsed.data)
          .map(c => c.code)
          .join('\t');
        if (
          oldCols !== newCols &&
          !window.confirm(
            'Column names or order changed. Publishing mid-event will shift spreadsheet columns. Publish live anyway?',
          )
        ) {
          return;
        }
      }
    } catch {
      // Let publishLiveConfig report the JSON syntax error
    }

    setSaving(true);
    setError(null);
    sessionStorage.setItem('qrscout_admin_pin', adminPin.trim());
    const result = await publishLiveConfig(currentConfigText, adminPin.trim());
    setSaving(false);

    if (!result.success) {
      setError(result.error.message);
      return;
    }
    props.onSave();
  }

  const handleUploadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, [fileInputRef]);

  async function handleUploadChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    event.currentTarget.value = '';
    try {
      const result = setConfig(await file.text());
      setError(result.success ? null : result.error.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read config');
    }
  }

  return (
    <div className="flex flex-col gap-2 h-full min-h-0">
      {error && (
        <div className="shrink-0 bg-red-100 text-red-800 px-3 py-2 rounded-lg text-sm flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="font-bold px-1.5 hover:opacity-70"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}
      <div className="flex-1 min-h-0 rounded-lg overflow-hidden">
        <Editor
          height="100%"
          defaultLanguage="json"
          value={currentConfigText}
          theme="vs-dark"
          onValidate={markers => {
            const severeErrors = markers.filter(m => m.severity > 4);
            setErrorCount(severeErrors.length);
            setWarnCount(markers.length - severeErrors.length);
          }}
          onChange={value => setCurrentConfigText(value ?? '')}
        />
      </div>
      <div className="shrink-0 flex flex-row items-center gap-3 flex-wrap pt-1">
        <Input
          type="password"
          placeholder="Admin PIN"
          value={adminPin}
          onChange={e => setAdminPin(e.target.value)}
          className="w-44 rounded-lg !border-2 !border-foreground/70 bg-secondary/40 px-3 text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-foreground"
        />

        <Button
          variant="destructive"
          onClick={() => void saveLiveForEveryone()}
          disabled={saving || currentConfigText.length === 0 || errorCount > 0}
        >
          <Globe className="h-5 w-5" />
          {saving ? 'Saving Live…' : 'Save Config Live'}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary">
              <Menu className="h-5 w-5" />
              Options
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={saveLocalOnly}>
              Save Local Only (This Device)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => resetToDefaultConfig()}>
              Reset To Default Config
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => downloadConfig(config)}>
              Download Backup JSON
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleUploadClick}>
              Upload JSON File
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Input
          type="file"
          ref={fileInputRef}
          onChange={handleUploadChange}
          className="hidden"
          aria-hidden="true"
          accept=".json,application/json"
        />
      </div>
    </div>
  );
}