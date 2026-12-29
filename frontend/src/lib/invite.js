import { toast } from 'sonner';

export const shareInvite = (code) => share(`/t/${code}`, `Join my table. Code ${code}`, `Table code: ${code}`);

export const shareClub = (club) => share(`/c/${club.joinCode}`, `Join ${club.name} on Betrix`, `Club code: ${club.joinCode}`);

/** The phone's share sheet, or a copied link where there is none. */
async function share(path, text, fallback) {
  const url = window.location.origin + path;
  try {
    if (navigator.share) await navigator.share({ title: 'Poker on Betrix', text, url });
    else {
      await navigator.clipboard.writeText(url);
      toast.success('Invite link copied');
    }
  } catch (e) {
    if (e.name !== 'AbortError') toast.info(fallback, { duration: 10000 }); // closing the share sheet is not a failure
  }
}
