import { toast } from 'sonner';

/** The phone's share sheet, or a copied link where there is none. */
export async function shareInvite(code) {
  const url = `${window.location.origin}/t/${code}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Poker on Betrix', text: `Join my table. Code ${code}`, url });
    else {
      await navigator.clipboard.writeText(url);
      toast.success('Invite link copied');
    }
  } catch (e) {
    if (e.name !== 'AbortError') toast.info(`Table code: ${code}`, { duration: 10000 }); // closing the share sheet is not a failure
  }
}
