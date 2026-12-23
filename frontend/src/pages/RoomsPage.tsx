import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { DoorOpen, Pencil, Plus } from 'lucide-react';
import { api, useApi, useWrite } from '../api';
import { requiredText } from '../forms';
import type { Room } from '../types';
import { Empty, ErrorNotice, Field, Loading, Modal, PageHeader, Success } from '../components/ui';
const schema = z.object({ name: requiredText('Room name', 80), description: z.string().trim().max(500) });
export function RoomsPage() {
  const query = useApi<Room[]>('/rooms'); const [editing, setEditing] = useState<Room | 'new' | null>(null); const [saved, setSaved] = useState(false);
  return <><PageHeader title="Rooms" description="A home for every exam. Keep your department’s spaces up to date." action={<button className="button primary" onClick={() => setEditing('new')}><Plus size={17} />Add room</button>} />{saved && <Success>Room details saved. Review any existing draft before publishing.</Success>}<ErrorNotice error={query.error} retry={() => void query.refetch()} />{query.isPending ? <Loading /> : !query.data?.length ? <div className="section-card"><Empty title="Add your first exam room" description="Rooms become available when you create exam requirements." /></div> : <div className="room-grid">{query.data.map(room => <article className="room-card" key={room.id}><div className="room-card-top"><span className="room-icon"><DoorOpen size={24} /></span><button className="icon-button" aria-label={`Edit ${room.name}`} onClick={() => setEditing(room)}><Pencil size={17} /></button></div><h2>{room.name}</h2><p>{room.description || 'No description added.'}</p><span className="badge blue">Exam venue</span></article>)}</div>}{editing && <RoomForm existing={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setSaved(true); }} />}</>;
}
function RoomForm({ existing, onClose, onSaved }: { existing?: Room; onClose: () => void; onSaved: () => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { name: existing?.name ?? '', description: existing?.description ?? '' } });
  const mutation = useWrite<Room, z.infer<typeof schema>>(values => api(existing ? `/rooms/${existing.id}` : '/rooms', { method: existing ? 'PUT' : 'POST', body: values }), onSaved);
  return <Modal title={existing ? 'Edit room' : 'Add a room'} description="Use the name staff will recognize on their duty schedule." onClose={() => !mutation.isPending && onClose()}><form noValidate onSubmit={handleSubmit(values => mutation.mutate(values))}><ErrorNotice error={mutation.error} /><Field label="Room name" error={errors.name?.message}><input {...register('name')} placeholder="e.g. Main Hall" /></Field><Field label="Description" error={errors.description?.message}><textarea {...register('description')} rows={3} placeholder="Building, floor, or directions (optional)" /></Field><div className="modal-footer"><button type="button" className="button" disabled={mutation.isPending} onClick={onClose}>Cancel</button><button className="button primary" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : existing ? 'Save room' : 'Create room'}</button></div></form></Modal>;
}
