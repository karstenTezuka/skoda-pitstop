import { findNoteKey, noteKeyFor, type ParkedSpot } from '@/domain/parking';
import { useLog } from '@/hub/log-store';

import { promptText } from './prompt';

/** Prompts for a note on a parked spot; an empty note removes it. */
export function editParkingNote(spot: ParkedSpot) {
  const { parkingNotes, setParkingNote } = useLog.getState();
  const key = findNoteKey(spot, parkingNotes) ?? noteKeyFor(spot);
  promptText({
    title: 'Parking note',
    message: 'Where exactly? For example "Level B2, pillar 14".',
    defaultValue: parkingNotes[key] ?? '',
    onSubmit: (text) => setParkingNote(key, text),
  });
}
