import { EmptyState, LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <EmptyState page title="This page does not exist" action={<LinkButton href="/">Go to the start page</LinkButton>}>
      The link may be old, or the item may have been deleted.
    </EmptyState>
  );
}
