export function openFloatingPopup() {
  if (typeof window === "undefined") return null;
  return window.open(
    window.location.href,
    "aether-float",
    "popup=yes,resizable=yes,width=520,height=720",
  );
}
