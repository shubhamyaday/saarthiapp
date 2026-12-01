import { supabase, Guide } from './supabase';

export async function startChat(guide: Guide, language?: string | null): Promise<string> {
  const { data, error } = await supabase.from('sessions')
    .insert({ agent_id: guide.category, guide_id: guide.id, language: language ?? null }).select('id').single();
  if (error) throw new Error(error.message);
  return data.id as string;
}
export const rupees = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0 });
