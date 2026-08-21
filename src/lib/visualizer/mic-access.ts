export function isEmbedded(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function microphonePolicyAllows(): boolean | null {
  if (typeof document === "undefined") return null;
  try {
    const doc = document as Document & {
      permissionsPolicy?: { allowsFeature: (name: string) => boolean };
      featurePolicy?: { allowsFeature: (name: string) => boolean };
    };
    const policy = doc.permissionsPolicy ?? doc.featurePolicy;
    if (policy?.allowsFeature) return policy.allowsFeature("microphone");
  } catch {
    /* ignore */
  }
  return null;
}

export function micBlockedByEmbed(): boolean {
  return isEmbedded() && microphonePolicyAllows() === false;
}

export const MIC_TRACK_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: true,
};
