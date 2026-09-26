import { Briefcase } from "@phosphor-icons/react/dist/csr/Briefcase";
import { CurrencyDollar } from "@phosphor-icons/react/dist/csr/CurrencyDollar";
import { Headphones } from "@phosphor-icons/react/dist/csr/Headphones";
import { ShoppingCart } from "@phosphor-icons/react/dist/csr/ShoppingCart";
import { UsersThree } from "@phosphor-icons/react/dist/csr/UsersThree";
import type { DepartmentId } from "@operra/contracts";

export function DepartmentIcon({
  id,
  size = 20,
}: {
  id: DepartmentId;
  size?: number;
}) {
  const props = { size, weight: "duotone" as const, "aria-hidden": true };
  switch (id) {
    case "customer_service":
      return <Headphones {...props} />;
    case "recruitment":
      return <UsersThree {...props} />;
    case "finance":
      return <CurrencyDollar {...props} />;
    case "procurement":
      return <ShoppingCart {...props} />;
    case "sales":
      return <Briefcase {...props} />;
  }
}
