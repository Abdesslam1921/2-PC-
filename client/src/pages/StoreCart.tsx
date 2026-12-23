import CartView from "@/pages/CartView";
import FloatingChatbot from "@/components/FloatingChatbot";

export default function StoreCart() {
  return (
    <>
      <CartView />
      <FloatingChatbot audience="buyer" />
    </>
  );
}
