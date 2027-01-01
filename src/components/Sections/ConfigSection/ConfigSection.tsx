import { getColumns } from '@/util/columns';
import { MatchDataFetcher } from '@/components/QR';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { syncLiveConfig, useQRScoutState } from '@/store/store';
import { Copy, Edit2, RefreshCw } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Section } from '../../core/Section';
import { ThemeSelector } from './ThemeSelector';

const ConfigEditor = lazy(() => import('@/components/ConfigEditor'));

export function ConfigSection() {
  const [showEditor, setShowEditor] = useState(false);
  const formData = useQRScoutState(state => state.formData);
  const [error, setError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  async function handleSync() {
    setSyncing(true);
    setError(null);
    const result = await syncLiveConfig();
    setSyncing(false);
    if (!result.success) {
      setSyncMessage('Offline — using saved config');
    } else if (result.data.updated) {
      setSyncMessage('Updated to latest live config');
    } else {
      setSyncMessage('Already on latest live config');
    }
    window.setTimeout(() => setSyncMessage(null), 3500);
  }

  return (
    <Section>
      <div className="flex flex-col justify-center items-center gap-4 w-full max-w-full">
        {error && (
          <div className="bg-red-100 text-red-800 p-2 rounded-lg w-full">
            {error}
          </div>
        )}
        {syncMessage && (
          <div className="bg-secondary text-secondary-foreground p-2 rounded-lg w-full text-xs">
            {syncMessage}
          </div>
        )}
        <Button
          variant="secondary"
          onClick={() =>
            navigator.clipboard.writeText(
              getColumns(formData)
                .map(column => column.title)
                .join('\t'),
            )
          }
          className="text-xs sm:text-sm w-full max-w-[200px]"
        >
          <Copy className="h-5 w-5 flex-shrink-0" />
          <span className="overflow-hidden text-ellipsis">
            Copy Column Names
          </span>
        </Button>

        <MatchDataFetcher
          onError={setError}
          className="text-xs sm:text-sm w-full max-w-[200px]"
        />

        <Button
          variant="secondary"
          onClick={() => void handleSync()}
          disabled={syncing}
          className="text-xs sm:text-sm w-full max-w-[200px]"
        >
          <RefreshCw
            className={`h-5 w-5 flex-shrink-0 ${syncing ? 'animate-spin' : ''}`}
          />
          <span className="overflow-hidden text-ellipsis">
            {syncing ? 'Syncing…' : 'Sync Live Config'}
          </span>
        </Button>

        <Sheet open={showEditor} onOpenChange={setShowEditor}>
          <SheetTrigger asChild>
            <Button
              variant="secondary"
              className="text-xs sm:text-sm w-full max-w-[200px]"
            >
              <Edit2 className="h-5 w-5 flex-shrink-0" />
              <span className="overflow-hidden text-ellipsis">Edit Config</span>
            </Button>
          </SheetTrigger>
          <SheetContent
            side="bottom"
            className="w-full h-full flex flex-col overflow-hidden"
          >
            <SheetHeader className="shrink-0">
              <SheetTitle>Edit Config</SheetTitle>
            </SheetHeader>
            <div className="flex-1 min-h-0 mt-2">
              <Suspense fallback={<p>Loading editor…</p>}>
                <ConfigEditor onSave={() => setShowEditor(false)} />
              </Suspense>
            </div>
          </SheetContent>
        </Sheet>
        <ThemeSelector />
      </div>
    </Section>
  );
}