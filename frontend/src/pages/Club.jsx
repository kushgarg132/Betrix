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
import Leaderboard from '@/components/club/Leaderboard';
import NightList from '@/components/club/NightList';
import ClubNameForm from '@/components/club/ClubNameForm';
import Person from '@/components/ui/person';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { shareClub } from '@/lib/invite';
import { cn } from '@/lib/utils';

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
      <PageWrapper className="max-w-[90rem]">
        {error ? (
          <div className="py-16 text-center space-y-4">
            <h1 className="font-display text-4xl">You are not in this club</h1>
            <p className="text-text-muted">Ask a member for the club link.</p>
            <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4 decoration-border-strong hover:decoration-text">Go home</Link>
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
    .then(() => navigate('/clubs', { replace: true }))
    .catch((e) => toast.error(e.message));

  return (
    <PageWrapper className="max-w-[90rem] space-y-10">
      <header className="space-y-7">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <h1 className="font-display text-[clamp(2.75rem,12vw,5rem)] leading-none break-words">{club.name}</h1>
            <p className="text-text-muted mt-3">
              {club.members.length} {club.members.length === 1 ? 'member' : 'members'}{clubNights.length > 0 && `, ${clubNights.length} ${clubNights.length === 1 ? 'night' : 'nights'} together`}
            </p>
          </div>
          <div className="flex gap-2.5 flex-wrap shrink-0">
            <Button size="lg" className="max-sm:flex-1" variant={club.liveTables.length ? 'surface' : 'default'} onClick={openCreate}>Start tonight&rsquo;s game</Button>
            <Button size="lg" className="max-sm:flex-1" variant="surface" onClick={() => shareClub(club)}>Invite to the club</Button>
          </div>
        </div>
        {club.liveTables.length > 0 && (
          <ul className="space-y-2">{club.liveTables.map((t, i) => <li key={t.id}><LiveTable table={t} primary={i === 0} /></li>)}</ul>
        )}
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)] gap-x-20 gap-y-12 items-start">
        <section>
          <div className="flex items-center justify-between gap-x-3 flex-wrap mb-2">
            <h2 className="font-display text-3xl">Leaderboard</h2>
            <div className="flex -mr-1" role="group" aria-label="Period">
              {[[null, 'All time'], [30, 'Last 30 days']].map(([value, label]) => (
                <Button key={label} variant="ghost" className={cn('px-4', days === value ? 'bg-seat' : 'text-text-muted')} aria-pressed={days === value} onClick={() => setDays(value)}>{label}</Button>
              ))}
            </div>
          </div>
          {leaderboard.length === 0 ? (
            <p className="text-text-muted border-t border-border pt-5 max-w-prose">
              {days ? 'No nights in the last 30 days.' : 'When your first night ends, everyone’s results appear here and add up from night to night.'}
            </p>
          ) : <Leaderboard rows={leaderboard} />}
        </section>

        <div className="space-y-12">
          {clubNights.length > 0 && (
            <section>
              <h2 className="font-display text-3xl mb-3">Nights</h2>
              <NightList nights={clubNights} />
            </section>
          )}

          <section>
            <div className="flex items-center justify-between gap-3 mb-1">
              <h2 className="font-display text-3xl">Members</h2>
              {club.isOwner && <Button variant="ghost" className="-mr-3" aria-pressed={managing} onClick={() => setManaging(!managing)}>{managing ? 'Done' : 'Manage'}</Button>}
            </div>
            <ul className="border-t border-border">
              {club.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-x-2 min-h-15 py-2 flex-wrap border-b border-border">
                  <Person name={m.name} avatar={m.avatar} note={m.isOwner ? 'owner' : m.isYou && 'you'} />
                  {managing && !m.isYou && (
                    <span className="flex">
                      <ConfirmButton variant="ghost" className="px-3" aria-label={`Make ${m.name} the owner`} confirm="Hand over the club?"
                        onConfirm={() => { setManaging(false); run(handOver, { memberId: m.id }, `${m.name} is the owner now`); }}>Make owner</ConfirmButton>
                      <ConfirmButton variant="ghost" className="px-3" aria-label={`Remove ${m.name}`} confirm="Remove?"
                        onConfirm={() => run(removeMember, { memberId: m.id }, 'Removed. The club link has changed too.')}>Remove</ConfirmButton>
                    </span>
                  )}
                </li>
              ))}
            </ul>

            {managing ? (
              <div className="space-y-4 pt-5">
                <ClubNameForm key={club.name} action="Rename" initial={club.name}
                  onSave={(name) => rename({ variables: { clubId: id, name } }).then(() => refetch())} />
                <div className="flex gap-2 flex-wrap">
                  <ConfirmButton variant="surface" confirm="The old link stops working. Replace?"
                    onConfirm={() => run(replaceCode, {}, 'New club link ready')}>Replace the club link</ConfirmButton>
                  <ConfirmButton variant="surface" confirm="Delete for everyone?" onConfirm={() => goodbye(remove)}>Delete the club</ConfirmButton>
                </div>
              </div>
            ) : !club.isOwner && (
              <ConfirmButton variant="ghost" className="mt-2 -ml-5" confirm="Leave this club?" onConfirm={() => goodbye(leave)}>Leave the club</ConfirmButton>
            )}
          </section>
        </div>
      </div>
      {createModal}
    </PageWrapper>
  );
}
