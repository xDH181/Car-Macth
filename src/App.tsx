import {
  CAR_COLORS,
  CAR_VIEWS,
  COLOR_META,
  TUNNEL_DIRECTIONS,
  getCarSpriteUrl,
  getKeySpriteUrl,
  getLongTunnelSpriteUrl,
  getObstacleSpriteUrl,
} from './assets/spriteCatalog';

export default function App() {
  return (
    <div className="min-h-screen bg-studio-bg text-slate-50">
      <header className="border-b border-studio-border bg-studio-panel px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              CarMatch Studio
            </h1>
            <p className="text-sm text-slate-300">
              Gate 1 — Architecture Scaffold &amp; Extracted Transparent Sprite Kit
            </p>
          </div>
          <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300">
            60 Sprites Extracted
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        <section className="rounded-2xl border border-studio-border bg-studio-panel p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-white">
            Xe (6 màu × 4 trạng thái)
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CAR_COLORS.flatMap((color) =>
              CAR_VIEWS.map((view) => (
                <div
                  key={`${color}-${view}`}
                  className="flex flex-col items-center gap-2 rounded-xl border border-studio-border bg-studio-elevated p-3"
                >
                  <div className="checkerboard-preview flex h-24 w-24 items-center justify-center rounded-lg p-2">
                    <img
                      src={getCarSpriteUrl(color, view)}
                      alt={`${COLOR_META[color].labelVi} ${view}`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-200">
                    {COLOR_META[color].labelVi} · {view}
                  </span>
                </div>
              )),
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-studio-border bg-studio-panel p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-white">
            Tường, Hộp mù &amp; Hầm đơn (đã làm sạch số tĩnh)
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            {(['wall', 'blind-box', ...TUNNEL_DIRECTIONS.map((d) => `tunnel-${d}` as const)] as const).map(
              (kind) => (
                <div
                  key={kind}
                  className="flex flex-col items-center gap-2 rounded-xl border border-studio-border bg-studio-elevated p-3"
                >
                  <div className="checkerboard-preview flex h-24 w-24 items-center justify-center rounded-lg p-2">
                    <img
                      src={getObstacleSpriteUrl(kind)}
                      alt={kind}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-200">{kind}</span>
                </div>
              ),
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-studio-border bg-studio-panel p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-white">
            Chìa khóa &amp; Hầm dài có khóa (6 màu + 3 mảnh modular)
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
            {CAR_COLORS.map((color) => (
              <div
                key={color}
                className="flex flex-col items-center gap-3 rounded-xl border border-studio-border bg-studio-elevated p-3"
              >
                <div className="checkerboard-preview flex h-16 w-16 items-center justify-center rounded-lg p-2">
                  <img
                    src={getKeySpriteUrl(color)}
                    alt={`Key ${color}`}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="checkerboard-preview flex h-44 w-20 flex-col items-center justify-center rounded-lg p-2">
                  <img
                    src={getLongTunnelSpriteUrl(color, 'tail')}
                    alt={`Long tunnel ${color} tail`}
                    className="w-full object-contain"
                  />
                  <img
                    src={getLongTunnelSpriteUrl(color, 'body')}
                    alt={`Long tunnel ${color} body`}
                    className="w-full object-contain"
                  />
                  <img
                    src={getLongTunnelSpriteUrl(color, 'door')}
                    alt={`Long tunnel ${color} door`}
                    className="w-full object-contain"
                  />
                </div>
                <span className="text-xs font-medium text-slate-200">
                  {COLOR_META[color].labelVi}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
