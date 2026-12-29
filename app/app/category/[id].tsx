import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Loading } from '@/components/ui';

/** Each subject has one lead guide, so a subject link opens that guide. */
export default function Category() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = useRouter();
  useEffect(() => {
    supabase.from('guides').select('id').eq('category', id).eq('featured', true).eq('status', 'live').limit(1).maybeSingle()
      .then(({ data }) => r.replace(data ? `/guide/${data.id}` : '/(tabs)/guides'));
  }, [id, r]);
  return <Loading />;
}
