import { Slot } from 'expo-router';

import { AppDrawer } from '@/components/AppDrawer';
import { Sidebar } from '@/components/Sidebar';

/** Écran principal : le chat, avec l'historique dans le drawer. */
export default function MainLayout() {
  return (
    <AppDrawer sidebar={<Sidebar />}>
      <Slot />
    </AppDrawer>
  );
}
