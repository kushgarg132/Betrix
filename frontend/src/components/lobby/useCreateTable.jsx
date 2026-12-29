import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@apollo/client/react';
import { CREATE_GAME } from '@/graphql/mutations';
import CreateGameModal from './CreateGameModal';

/** The "new table" dialog and what happens after it: you sit down at your table. */
export function useCreateTable(clubs, clubId) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [createGame] = useMutation(CREATE_GAME);

  const submit = async (smallBlindAmount, bigBlindAmount, publicTable, club) => {
    setLoading(true);
    setError('');
    try {
      const input = { smallBlindAmount, bigBlindAmount, publicTable, ...(club && { clubId: club }) };
      const { data } = await createGame({ variables: { input } });
      setOpen(false);
      navigate(`/game/${data.createGame.id}`, { state: { sit: true } });
    } catch (e) {
      setError(e.message || 'Failed to create table. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return {
    openCreate: () => { setError(''); setOpen(true); },
    createModal: (
      <CreateGameModal open={open} onClose={() => setOpen(false)} onSubmit={submit} loading={loading} error={error}
        clubs={clubs} clubId={clubId} />
    ),
  };
}
