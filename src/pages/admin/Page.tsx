import { Empty } from "../../components/ui";
export function Page({ title }: { title: string }) {
  return (
    <>
      <h1 className="mb-6">{title}</h1>
      <Empty>{title} tools will be available in a later phase.</Empty>
    </>
  );
}
