import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client/react';
import { toast } from 'sonner';
import { CLUB_PAGE } from '@/graphql/queries';
import {
  DELETE_CLUB, HAND_OVER_CLUB, LEAVE_CLUB, REMOVE_CLUB_MEMBER, RENAME_CLUB, REPLACE_CLUB_CODE,
} from '@/graphql/mutations';
import PageWrapper from '@/components/layout/PageWrapper';
import { useCreateTable } from '@/components/lobby/useCreateTable';
import LiveTable from '@/components/club/LiveTable';
import NightList from '@/components/club/NightList';
import ClubNameForm from '@/components/club/ClubNameForm';
import Person from '@/components/ui/person';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { shareClub } from '@/lib/invite';
import { cn, formatNet } from '@/lib/utils';

/** Asks a second time before it does something you cannot take back. */
function ConfirmButton({ children, confirm, onConfirm, ...props }) {
  const [asked, setAsked] = useState(false);
  return (
    <Button {...props} variant={asked ? 'danger' : props.variant} onBlur={() => setAsked(false)}
      onClick={() => { if (asked) { setAsked(false); onConfirm(); } else setAsked(true); }}>
      {asked ? confirm : children}
    </Button>
  );
}

export default function Club() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [days, setDays] = useState(null);
  const { data: fresh, previousData, error, refetch } = useQuery(CLUB_PAGE, {
    variables: { id, days }, pollInterval: 30000,
  });
  const data = fresh || previousData;
  const { openCreate, createModal } = useCreateTable(data ? [data.club] : [], id);
  const [managing, setManaging] = useState(false);
  const [leave] = useMutation(LEAVE_CLUB);
  const [remove] = useMutation(DELETE_CLUB);
  const [rename] = useMutation(RENAME_CLUB);
  const [replaceCode] = useMutation(REPLACE_CLUB_CODE);
  const [removeMember] = useMutation(REMOVE_CLUB_MEMBER);
  const [handOver] = useMutation(HAND_OVER_CLUB);

  if (!data) {
    return (
      <PageWrapper className="max-w-2xl">
        {error ? (
          <div className="py-16 text-center space-y-4">
            <h1 className="text-xl font-semibold text-text">You are not in this club</h1>
            <p className="text-text-muted text-sm">Ask a member for the club link.</p>
            <Link to="/lobby" className="inline-flex h-11 items-center text-neon-cyan text-sm">Go to the lobby</Link>
          </div>
        ) : <Skeleton className="h-96 w-full" aria-busy="true" />}
      </PageWrapper>
    );
  }

  const { club, clubNights, leaderboard } = data;
  const run = (mutate, variables, done) => mutate({ variables: { clubId: id, ...variables } })
    .then(() => { if (done) toast.success(done); return refetch(); })
    .catch((e) => toast.error(e.message));
  const goodbye = (mutate) => mutate({ variables: { clubId: id } })
    .then(() => navigate('/lobby', { replace: true }))
    .catch((e) => toast.error(e.message));

  return (
    <PageWrapper className="max-w-2xl space-y-10 pb-24">
      <header className="space-y-4">
        <h1 className="font-display text-3xl font-bold text-text break-words">{club.name}</h1>
        {club.liveTables.length > 0 && (
          <ul className="space-y-2">{club.liveTables.map((t) => <li key={t.id}><LiveTable table={t} /></li>)}</ul>
        )}
        <div className="flex gap-2 flex-wrap">
          <Button variant={club.liveTables.length ? 'surface' : 'default'} onClick={openCreate}>Start tonight&rsquo;s game</Button>
          <Button variant="surface" onClick={() => shareClub(club)}>Invite to the club</Button>
        </div>
      </header>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-lg font-semibold text-text">Leaderboard</h2>
          <div className="flex gap-1" role="group" aria-label="Period">
            {[[null, 'All time'], [30, 'Last 30 days']].map(([value, label]) => (
              <Button key={label} variant={days === value ? 'outline' : 'ghost'} aria-pressed={days === value} onClick={() => setDays(value)}>{label}</Button>
            ))}
          </div>
        </div>
        {leaderboard.length === 0
          ? <p className="text-text-muted text-sm">No nights {days ? 'in the last 30 days' : 'yet'}. Results appear here when a night ends.</p>
          : (
            <ol className="divide-y divide-border border-y border-border">
              {leaderboard.map((r) => (
                <li key={r.name + r.avatar} className="flex items-center justify-between gap-4 min-h-16 py-2">
                  <span className="min-w-0">
                    <Person name={r.name} avatar={r.avatar} note={r.isYou && 'you'} />
                    <span className="block pl-12 text-text-muted text-xs">
                      {r.nights} {r.nights === 1 ? 'night' : 'nights'}, best {formatNet(r.bestNight)}
                    </span>
                  </span>
                  <span className={cn('font-mono tabular-nums text-base', r.net > 0 ? 'text-success' : 'text-text-muted')}>{formatNet(r.net)}</span>
                </li>
              ))}
            </ol>
          )}
      </section>

      {clubNights.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-text">Nights</h2>
          <NightList nights={clubNights} />
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-text">Members</h2>
          {club.isOwner && <Button variant="ghost" aria-pressed={managing} onClick={() => setManaging(!managing)}>{managing ? 'Done' : 'Manage'}</Button>}
        </div>
        <ul className="divide-y divide-border border-y border-border">
          {club.members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 min-h-14 py-1 flex-wrap">
              <Person name={m.name} avatar={m.avatar} note={m.isOwner ? 'owner' : m.isYou && 'you'} />
              {managing && !m.isYou && (
                <span className="flex gap-1">
                  <ConfirmButton variant="ghost" aria-label={`Make ${m.name} the owner`} confirm="Hand over the club?"
                    onConfirm={() => { setManaging(false); run(handOver, { memberId: m.id }, `${m.name} is the owner now`); }}>Make owner</ConfirmButton>
                  <ConfirmButton variant="ghost" aria-label={`Remove ${m.name}`} confirm="Remove?"
                    onConfirm={() => run(removeMember, { memberId: m.id }, 'Removed. The club link has changed too.')}>Remove</ConfirmButton>
                </span>
              )}
            </li>
          ))}
        </ul>

        {managing ? (
          <div className="space-y-4 pt-2">
            <ClubNameForm key={club.name} action="Rename" initial={club.name}
              onSave={(name) => rename({ variables: { clubId: id, name } }).then(() => refetch())} />
            <div className="flex gap-2 flex-wrap">
              <ConfirmButton variant="surface" confirm="The old link stops working. Replace?"
                onConfirm={() => run(replaceCode, {}, 'New club link ready')}>Replace the club link</ConfirmButton>
              <ConfirmButton variant="surface" confirm="Delete for everyone?" onConfirm={() => goodbye(remove)}>Delete the club</ConfirmButton>
            </div>
          </div>
        ) : !club.isOwner && (
          <ConfirmButton variant="ghost" confirm="Leave this club?" onConfirm={() => goodbye(leave)}>Leave the club</ConfirmButton>
        )}
      </section>
      {createModal}
    </PageWrapper>
  );
}
