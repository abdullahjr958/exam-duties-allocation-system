import { z } from 'zod';
import { pakistanInputToIso } from './lib';
export const requiredText = (label: string, max = 200) => z.string().trim().min(1, `${label} is required.`).max(max, `Use ${max} characters or fewer.`);
export const localDateTime = z.string().refine(value => { try { pakistanInputToIso(value); return true; } catch { return false; } }, 'Enter a valid date and time.');
export const numberInput = { valueAsNumber: true } as const;
export const nullableNumberInput = { setValueAs: (value: string | number | null | undefined) => value === '' || value === null || value === undefined ? null : Number(value) };
export const windowSchema = z.object({ startsAt: localDateTime, endsAt: localDateTime }).refine(value => value.startsAt < value.endsAt, { message: 'End must be after start.', path: ['endsAt'] });
