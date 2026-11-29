import { Award, Coins, RotateCcw, Skull, Trophy } from 'lucide-react';
import { getRankInfo, HudSnapshot, MAP_PRESETS } from '../game/types';

interface ResultOverlayProps {
  hud: HudSnapshot;
  goldEarned: number;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export function ResultOverlay({ hud, goldEarned, onPlayAgain, onBackToLobby }: ResultOverlayProps) {
  const isVictory = hud.phase === 'victory';
  const rank = getRankInfo(hud.rankPoints);
  const mapName = MAP_PRESETS.find((m) => m.id === hud.mapId)?.name || 'Đảo Quân Sự';

  const mins = Math.floor(hud.survivalSeconds / 60);
  const secs = hud.survivalSeconds % 60;
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0B0E14]/88 p-6">
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#111622] p-7 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-5">
          <div>
            <div className="text-xs font-semibold tracking-wider text-slate-400">
              {mapName}
              <span className="mx-1.5">·</span>
              {hud.isDuelMatch
                ? 'Solo 1v1'
                : hud.teamMode === '10v10'
                ? 'Đấu Đội 10v10'
                : hud.teamMode === 'squad'
                ? 'Đấu Đội 4v4'
                : 'Đấu Đơn'}
              <span className="mx-1.5">·</span>
              {isVictory ? 'Chiến thắng tuyệt đối' : `Bị hạ gục bởi ${hud.eliminatedBy || 'Đối thủ'}`}
            </div>
            <h1
              className={`mt-1 font-display text-4xl font-bold tracking-wider ${
                isVictory ? 'text-amber-400' : 'text-red-400'
              }`}
            >
              {isVictory ? 'BOOYAH!' : `HẠNG #${hud.placement}`}
            </h1>
          </div>
          <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-white/10 bg-white/5">
            {isVictory ? (
              <Trophy className="h-8 w-8 text-amber-400" />
            ) : (
              <Skull className="h-8 w-8 text-red-400" />
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold">
          <span className="text-amber-200">Thưởng Vàng Nâng Cấp Súng</span>
          <span className="flex items-center gap-1.5 font-mono-hud text-sm font-bold text-amber-300">
            <Coins className="h-4 w-4 text-amber-400" />
            +{goldEarned} Vàng
          </span>
        </div>

        {hud.queueType === 'ranked' && (
          <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4" style={{ color: rank.color }} />
                <span className="font-display text-sm font-bold text-white">
                  {rank.tierName} {rank.division}
                </span>
                <span className="font-mono-hud text-xs text-slate-400">({rank.points} RP)</span>
              </div>
              <span
                className={`font-mono-hud text-sm font-bold ${
                  hud.rankDelta >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {hud.rankDelta >= 0 ? `+${hud.rankDelta}` : hud.rankDelta} RP
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full transition-all"
                style={{ width: `${Math.round(rank.progress * 100)}%`, backgroundColor: rank.color }}
              />
            </div>
          </div>
        )}

        <div className="my-5 grid grid-cols-2 gap-3 font-mono-hud">
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
            <div className="text-xs text-slate-400">Hạ Gục</div>
            <div className="mt-1 font-display text-2xl font-bold text-white">{hud.kills}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
            <div className="text-xs text-slate-400">Sát Thương</div>
            <div className="mt-1 font-display text-2xl font-bold text-amber-400">{hud.damageDealt}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
            <div className="text-xs text-slate-400">Headshot</div>
            <div className="mt-1 font-display text-2xl font-bold text-red-400">{hud.headshots}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
            <div className="text-xs text-slate-400">Sinh Tồn</div>
            <div className="mt-1 font-display text-2xl font-bold text-sky-400">{timeStr}</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToLobby}
            className="flex-1 rounded-xl border border-white/15 bg-white/5 px-5 py-3 font-display text-sm font-bold text-slate-200 hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
          >
            VỀ SẢNH CHỜ
          </button>
          {!hud.isDuelMatch && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 font-display text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{hud.isOnlineMatch ? 'GHÉP TRẬN MỚI' : 'CHƠI LẠI'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
