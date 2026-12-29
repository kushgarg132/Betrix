import React from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { toast } from 'sonner';
import { ADMIN_OVERVIEW } from '@/graphql/queries';
import { DELETE_GAME } from '@/graphql/mutations';
import { nightDate } from '@/components/club/NightList';
import PageWrapper from '@/components/layout/PageWrapper';
import ConfirmButton from '@/components/ui/confirm-button';
import Empty from '@/components/ui/empty';
import PlayerAvatar from '@/components/ui/player-avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { formatBlinds } from '@/lib/utils';

const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const rest = (w) => `${count(w.hands, 'hand')}, ${count(w.people, 'person', 'people')} and ${count(w.newAccounts, 'new account')}`;
const openFor = (since) => {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(since)) / 60000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

function Table({ table, onClose }) {
  return (
    <li className="flex flex-wrap sm:flex-nowrap items-center gap-x-5 gap-y-3 py-4 border-b border-border">
      <span aria-hidden="true" className="flex shrink-0 -space-x-3 sm:order-1">
        {table.players.map((p, i) => (
          <span key={i} className="size-11 rounded-full overflow-hidden flex items-center justify-center bg-seat border border-border-strong"><PlayerAvatar avatar={p.avatar} name={p.name} /></span>
        ))}
      </span>
      <div className="basis-full sm:basis-0 grow min-w-0">
        <p className="font-semibold break-words">
          {table.hostName}&rsquo;s table <span className="font-normal text-text-muted">{table.playing ? 'playing' : 'between hands'}{table.publicTable && ', public'}</span>
        </p>
        <p className="text-sm break-words">{table.players.map((p) => (p.isBot ? `${p.name} (bot)` : p.name)).join(', ') || 'Nobody seated'}</p>
        <p className="text-text-muted text-sm">
          {table.clubName && `${table.clubName}, `}{formatBlinds(table.smallBlindAmount, table.bigBlindAmount)}, {count(table.hands, 'hand')}, open for {openFor(table.createdAt)}
        </p>
        {table.stuck && <p className="alert text-sm mt-2">Stuck: a turn ran out and the game did not move on.</p>}
      </div>
      <ConfirmButton variant="surface" confirm="Close it now" className="shrink-0 sm:order-2" onConfirm={onClose}>Close table</ConfirmButton>
    </li>
  );
}

/** For the owner of the site: is it used, and is anything stuck. Never anyone's cards. */
export default function AdminPanel() {
  const { data, error, refetch } = useQuery(ADMIN_OVERVIEW, { pollInterval: 30000, fetchPolicy: 'cache-and-network' });
  const [closeTable] = useMutation(DELETE_GAME);

  if (!data) {
    return (
      <PageWrapper className="max-w-[90rem]">
        {error ? <Empty drawing="page" title="This page is for the owner" text="Sign in with the owner's account." error={error} onRetry={refetch} />
          : <Skeleton className="h-96 w-full" aria-busy="true" />}
      </PageWrapper>
    );
  }

  const { thisWeek, lastWeek, tables, nights, clubs } = data.adminOverview;
  const close = (gameId) => closeTable({ variables: { gameId } })
    .then(() => { toast.success('Table closed. The results are kept.'); return refetch(); })
    .catch((e) => toast.error(e.message));

  return (
    <PageWrapper className="max-w-[90rem] space-y-14">
      <header>
        <h1 className="figure text-[clamp(2.75rem,12vw,5rem)] leading-none">{count(thisWeek.nights, 'night')} this week</h1>
        <p className="text-text-muted mt-4 max-w-prose">{rest(thisWeek)}. {lastWeek.nights ? `Last week: ${count(lastWeek.nights, 'night')}, ${rest(lastWeek)}.` : 'Nobody played last week.'}</p>
      </header>

      <section>
        <h2 className="font-display text-2xl mb-2">Open tables</h2>
        {tables.length === 0 ? <p className="text-text-muted">Nobody is playing right now.</p> : (
          <>
            <ul className="border-t border-border">{tables.map((t) => <Table key={t.id} table={t} onClose={() => close(t.id)} />)}</ul>
            <p className="text-text-muted text-sm mt-3">Closing ends the night for everyone there. Their results are kept.</p>
          </>
        )}
      </section>

      <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-x-16 gap-y-14 items-start">
        <section>
          <h2 className="font-display text-2xl mb-2">Latest nights</h2>
          {nights.length === 0 ? <p className="text-text-muted">No night has ended yet.</p> : (
            <ul className="border-t border-border">
              {nights.map((n) => (
                <li key={n.id} className="flex items-baseline justify-between gap-4 py-3.5 border-b border-border">
                  <span className="min-w-0">
                    <span className="block break-words">{n.people.join(', ') || 'Only bots'}</span>
                    <span className="block text-text-muted text-sm">{nightDate({ startedAt: n.startedAt ?? n.endedAt })}{n.clubName && `, ${n.clubName}`}</span>
                  </span>
                  <span className="shrink-0 text-text-muted text-sm tabular-nums">{count(n.hands, 'hand')}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h2 className="font-display text-2xl mb-2">Clubs</h2>
          {clubs.length === 0 ? <p className="text-text-muted">Nobody has started a club yet.</p> : (
            <ul className="border-t border-border">
              {clubs.map((c) => (
                <li key={c.id} className="py-3.5 border-b border-border">
                  <span className="block break-words">{c.name}</span>
                  <span className="block text-text-muted text-sm">
                    {count(c.members, 'member')}, {c.lastPlayedAt ? `${count(c.nights, 'night')}, last on ${nightDate({ startedAt: c.lastPlayedAt })}` : 'has not played yet'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PageWrapper>
  );
}
