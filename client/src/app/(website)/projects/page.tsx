import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { projectsMenuItems } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Проєкти',
  description:
    'Проєктне життя Good Library розділилося на «до» і «після». Етап «до» — це період 2016–2021 років, так зване нове життя у Старобільську, де за 5 років втілили понад 30 проєктів різного штибу. Етап «після» — життя впродовж великої війни у форматі мандрівної бібліотеки.',
};

export default function ProjectsPage() {
  return (
    <ContentPage
      category="projects"
      menu={projectsMenuItems}
      emptyMessage="Інформація про проєкти готується до публікації."
    />
  );
}
