import React, { useDeferredValue, useEffect, useState, useTransition } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, CirclePlay, Clock3, Eye, RefreshCw, RotateCcw, Search, Timer, X } from 'lucide-react';
import './styles.css';
import { loadManifest, loadRanking, startDiscovery } from './ranking-data.js';

const periods = [
  { id: 'day', label: '每天', days: 1 },
  { id: 'week', label: '每週', days: 7 },
  { id: 'month', label: '每月', days: 30 },
  { id: 'quarter', label: '每季', days: 90 },
  { id: 'year', label: '每年', days: 365 },
  { id: 'all', label: '全部', days: null },
];
const channels = [
  { handle: 'DawnAnimeClub', name: '破曉動漫社', url: 'https://www.youtube.com/@DawnAnimeClub' },
  { handle: 'aiStory008_01', name: '小七動漫社', url: 'https://www.youtube.com/@aiStory008_01' },
  { handle: 'kkanimeclub', name: 'KK動漫社 Anime Club', url: 'https://www.youtube.com/@kkanimeclub' },
  { handle: 'shengshidrama', name: '盛世短劇', url: 'https://www.youtube.com/@shengshidrama' },
  { handle: 'UCt42cIL0kxzKTrJE9k1A0QA', name: '天天看動漫', url: 'https://www.youtube.com/channel/UCt42cIL0kxzKTrJE9k1A0QA' },
  { handle: 'UCCYQt74pW9UEu-XIRFOYkxA', name: '月月動漫社', url: 'https://www.youtube.com/channel/UCCYQt74pW9UEu-XIRFOYkxA' },
];
const channelNames = new Map(channels.map((channel) => [channel.handle, channel.name]));
const PAGE_SIZE = 30;

const number = new Intl.NumberFormat('zh-TW', { notation: 'compact', maximumFractionDigits: 1 });
const fullNumber = new Intl.NumberFormat('zh-TW');
const date = new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'short', day: 'numeric' });
function formatAge(value) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000));
  if (days === 0) return '今天上架';
  if (days < 7) return `${days} 天前`;
  if (days < 30) return `${Math.floor(days / 7)} 週前`;
  if (days < 365) return `${Math.floor(days / 30)} 個月前`;
  return `${Math.floor(days / 365)} 年前`;
}

function formatDuration(value) {
  if (!Number.isFinite(value)) return null;
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const seconds = value % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function App() {
  const [manifest, setManifest] = useState(null);
  const [ranking, setRanking] = useState(null);
  const [discovery, setDiscovery] = useState(null);
  const [retry, setRetry] = useState(0);
  const [period, setPeriod] = useState('week');
  const [selectedChannel, setSelectedChannel] = useState('all');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [discoveryMode, setDiscoveryMode] = useState('series');
  const [page, setPage] = useState({ key: null, cursors: [-1], index: 0 });
  const [isPeriodPending, startPeriodTransition] = useTransition();
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    const controller = new AbortController();
    loadManifest(controller.signal).then((data) => {
      if (!controller.signal.aborted) setManifest(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError('目前無法載入排行資料。');
    });
    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    if (!selectedVideo) return undefined;
    const close = (event) => event.key === 'Escape' && setSelectedVideo(null);
    document.body.classList.add('panel-open');
    window.addEventListener('keydown', close);
    return () => {
      document.body.classList.remove('panel-open');
      window.removeEventListener('keydown', close);
    };
  }, [selectedVideo]);

  const activePeriod = periods.find((item) => item.id === period);
  const activeChannel = channels.find((item) => item.handle === selectedChannel);
  const filterKey = JSON.stringify([period, selectedChannel, deferredQuery]);
  const cursors = page.key === filterKey ? page.cursors : [-1];
  const pageIndex = page.key === filterKey ? page.index : 0;
  const after = cursors[pageIndex];
  const resultKey = JSON.stringify([manifest?.revision, filterKey, after]);
  const results = ranking?.key === resultKey ? ranking : null;
  const visibleVideos = results?.rows ?? [];
  const loading = !error && !results;
  const filterPending = isPeriodPending || query !== deferredQuery;

  useEffect(() => {
    setPage({ key: filterKey, cursors: [-1], index: 0 });
  }, [filterKey]);

  useEffect(() => {
    if (!manifest) return undefined;
    const controller = new AbortController();
    setError('');
    loadRanking(manifest, {
      days: activePeriod.days,
      channel: selectedChannel, channelNames, query: deferredQuery, limit: PAGE_SIZE, after,
    }, controller.signal).then((result) => {
      if (!controller.signal.aborted) setRanking({ ...result, key: resultKey });
    }).catch(() => {
      if (!controller.signal.aborted) setError('目前無法載入排行資料。');
    });
    return () => controller.abort();
  }, [manifest, resultKey, period, activePeriod.days, selectedChannel, deferredQuery, after, retry]);

  useEffect(() => {
    if (!manifest || !selectedVideo) return undefined;
    return startDiscovery(manifest, selectedVideo, setDiscovery);
  }, [manifest, selectedVideo]);

  const seriesVideos = discovery?.series ?? [];
  const relatedVideos = discovery?.related ?? [];
  const activeDiscoveryMode = discoveryMode === 'series' && discovery && !seriesVideos.length ? 'related' : discoveryMode;
  const discoveryVideos = activeDiscoveryMode === 'series' ? seriesVideos : relatedVideos;
  const openDiscovery = (video) => {
    if (video.id === selectedVideo?.id) return;
    setDiscovery(null);
    setDiscoveryMode('series');
    setSelectedVideo(video);
  };
  const changePage = (direction) => {
    const nextIndex = pageIndex + direction;
    const nextCursors = direction > 0 ? [...cursors.slice(0, pageIndex + 1), visibleVideos.at(-1).rank] : cursors;
    setPage({ key: filterKey, index: nextIndex, cursors: nextCursors });
    document.querySelector('.ranking')?.scrollIntoView({ block: 'start' });
  };

  return (
    <main>
      <header className="masthead">
        <div className="brand">
          <span className="brand-mark"><span>熱</span></span>
          <span><strong>熱門中國動漫</strong><small>MULTI CHANNEL RANKING</small></span>
        </div>
        <div className="header-actions">
          <a
            className="update-link"
            href="https://github.com/Archer8685/china-animate/actions/workflows/update-videos.yml"
            target="_blank"
            rel="noreferrer"
            title="登入 GitHub 後執行 Run workflow"
            aria-label="立即更新頻道內容"
          >
            <RefreshCw size={17} /> 立即更新
          </a>
        </div>
      </header>
      {manifest?.updatedAt && <div className="update-stamp">上次更新 {date.format(new Date(manifest.updatedAt))}</div>}
      <nav className="source-strip" aria-label="頻道來源">
        <span>頻道來源</span>
        {channels.map((channel) => (
          <a className="source-link" href={channel.url} target="_blank" rel="noreferrer" key={channel.handle}>
            <CirclePlay size={14} /> {channel.name} <ArrowUpRight size={13} />
          </a>
        ))}
      </nav>

      <section className="controls" aria-label="排行篩選">
        <div className="periods" role="tablist" aria-label="熱門期間">
          {periods.map((item) => (
            <button key={item.id} role="tab" aria-selected={period === item.id} onClick={() => startPeriodTransition(() => setPeriod(item.id))}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="channel-filter" role="tablist" aria-label="頻道篩選">
          <button type="button" role="tab" aria-selected={selectedChannel === 'all'} onClick={() => setSelectedChannel('all')}>
            全部頻道
          </button>
          {channels.map((channel) => (
            <button key={channel.handle} type="button" role="tab" aria-selected={selectedChannel === channel.handle} onClick={() => setSelectedChannel(channel.handle)}>
              {channel.name}
            </button>
          ))}
        </div>
        <label className="search">
          <Search size={19} />
          <span className="sr-only">搜尋影片或頻道名稱</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜尋影片或頻道名稱" />
          {query && <button onClick={() => setQuery('')} aria-label="清除搜尋">清除</button>}
        </label>
      </section>

      <section className="ranking">
        <div className="section-heading">
          <div><span>RANKING</span><h2>{activeChannel ? `${activeChannel.name}・${activePeriod.label}熱門影片` : `${activePeriod.label}熱門影片`}</h2></div>
          <p>第 {pageIndex + 1} 頁{results?.total != null && `・共 ${fullNumber.format(results.total)} 部作品`}</p>
        </div>
        {filterPending && <div className="filter-progress" role="status"><span />正在整理排行…</div>}

        {loading && <div className="status">正在整理放映清單…</div>}
        {error && <div className="status error">{error} <button type="button" onClick={() => { setError(''); setRetry((value) => value + 1); }}>重試</button></div>}
        {!loading && !error && visibleVideos.length === 0 && (
          <div className="status">這個期間沒有符合「{query || '目前條件'}」的影片，試試其他期間或關鍵字。</div>
        )}

        <div className="video-list">
          {visibleVideos.map((video, index) => (
            <article className="video-row" key={video.rank}>
              <div className="rank" aria-label={`第 ${pageIndex * PAGE_SIZE + index + 1} 名`}>{String(pageIndex * PAGE_SIZE + index + 1).padStart(2, '0')}</div>
              <a className="thumb" href={video.url} target="_blank" rel="noreferrer" aria-label={`觀看 ${video.displayTitle}`}>
                <img src={video.thumbnail} alt="" loading="lazy" />
                <span className="play">▶</span>
              </a>
              <div className="video-info">
                <button className="title-button" onClick={() => openDiscovery(video)} aria-haspopup="dialog"><h3>{video.displayTitle}</h3></button>
                {video.tags.length > 0 && (
                  <div className="video-tags" aria-label="影片標籤">
                    {video.tags.map((tag) => <span key={tag}>{tag}</span>)}
                  </div>
                )}
                <div className="meta">
                  {channelNames.get(video.channelHandle) && <span className="video-channel">{channelNames.get(video.channelHandle)}</span>}
                  <span title={`${fullNumber.format(video.viewCount)} 次觀看`}><Eye size={16} /> {number.format(video.viewCount)} 次觀看</span>
                  <span className="upload-date" title={formatAge(video.publishedTime)}><Clock3 size={15} /> {date.format(new Date(video.publishedTime))}</span>
                  {formatDuration(video.durationSeconds) && <span className="duration"><Timer size={15} /> {formatDuration(video.durationSeconds)}</span>}
                </div>
              </div>
              <div className="video-actions">
                <a className="watch" href={video.url} target="_blank" rel="noreferrer">觀看影片 <ArrowUpRight size={17} /></a>
              </div>
            </article>
          ))}
        </div>
        {(pageIndex > 0 || results?.more) && (
          <div className="ranking-pagination">
            <button type="button" disabled={pageIndex === 0} onClick={() => changePage(-1)}>上一頁</button>
            <button type="button" disabled={!results?.more} onClick={() => changePage(1)}>下一頁</button>
          </div>
        )}
      </section>

      {selectedVideo && (
        <div className="related-overlay" onMouseDown={(event) => event.target === event.currentTarget && setSelectedVideo(null)}>
          <aside className="related-panel" role="dialog" aria-modal="true" aria-labelledby="related-title">
            <div className="panel-head">
              <div><span>DISCOVER</span><h2 id="related-title">影片探索</h2></div>
              <button className="panel-close" onClick={() => setSelectedVideo(null)} aria-label="關閉相關影片"><X /></button>
            </div>

            <div className="selected-film">
              <img src={selectedVideo.thumbnail} alt="" />
              <div><small>因為你選了</small><h3>{selectedVideo.displayTitle}</h3></div>
              <a href={selectedVideo.url} target="_blank" rel="noreferrer" aria-label={`觀看 ${selectedVideo.displayTitle}`}><CirclePlay /></a>
            </div>

            <div className="discover-tabs" role="tablist" aria-label="影片探索方式">
              <button role="tab" aria-selected={activeDiscoveryMode === 'series'} disabled={!seriesVideos.length} onClick={() => setDiscoveryMode('series')}>
                同系列 <span>{discovery?.seriesCount ?? 0}</span>
              </button>
              <button role="tab" aria-selected={activeDiscoveryMode === 'related'} onClick={() => setDiscoveryMode('related')}>
                相關 <span>{relatedVideos.length}</span>
              </button>
            </div>

            <div className="match-note">
              {activeDiscoveryMode === 'series'
                ? '依作品名稱整理同系列內容，已排除季數、集數與合集範圍。'
                : '依片名中的角色、題材與主題詞推薦，並排除同系列及常見宣傳詞。'}
              {activeDiscoveryMode === 'series' && discovery?.seriesCount > seriesVideos.length && ' 僅顯示最新 60 部。'}
            </div>
            {!discovery ? (
              <div className="related-empty" role="status">正在分批搜尋影片…</div>
            ) : discovery.error ? (
              <div className="related-empty" role="alert">目前無法載入探索結果。請關閉面板後重試。</div>
            ) : discoveryVideos.length ? (
              <div className="related-results">
                {discoveryVideos.map(({ video, reasons }, index) => (
                  <article className="related-card" key={video.rank}>
                    <span className="related-rank">{String(index + 1).padStart(2, '0')}</span>
                    <a className="related-thumb" href={video.url} target="_blank" rel="noreferrer"><img src={video.thumbnail} alt="" loading="lazy" /></a>
                    <div>
                      <a href={video.url} target="_blank" rel="noreferrer"><h3>{video.displayTitle}</h3></a>
                      <p>{reasons.map((reason) => <span key={reason}>{reason}</span>)}</p>
                      <small>{number.format(video.viewCount)} 次觀看</small>
                    </div>
                    <button className="pivot" onClick={() => openDiscovery(video)} title="以這部影片繼續找" aria-label={`以 ${video.displayTitle} 繼續找相關影片`}><RotateCcw size={15} /></button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="related-empty">目前找不到足夠相似的影片，試試其他作品。</div>
            )}
          </aside>
        </div>
      )}

      <footer><span>資料來源：YouTube Data API</span><span>排名依目前觀看次數計算</span></footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
