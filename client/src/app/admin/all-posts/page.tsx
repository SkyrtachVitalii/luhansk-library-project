import ComingSoon from "@/components/ComingSoon/ComingSoon";

export default function AdminAllPostsPlaceholderPage() {
  return (
    <ComingSoon
      badge="У розробці (v1.1)"
      title="Керування постами"
      description="Перегляд, фільтрація та редагування списку публікацій у адмін-панелі заплановані на наступну ітерацію розробки (v1.1)."
      backHref="/admin"
      backLabel="На головну адмін-панелі"
    />
  );
}
