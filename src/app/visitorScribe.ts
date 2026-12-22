export const SCRIBE_ID = 'narrator';

export const VISITOR_HELP = [
  { title: 'Talk', text: 'Tap a villager to pick who to talk to, then tap the speech bubble to write. Press Return to send, or tap the mic and speak. It sends when you pause. Ask the Scribe for help, or choose Everyone to address the village.' },
  { title: 'Intervene', text: 'Ask a villager what they need. Carry their words to someone else or make a case in your own way. Try “Stoyan, talk to Samodiva about the swallows.” He’ll go and find her.' },
  { title: 'Listen', text: 'By default you hear the whole village, one conversation at a time. Hold a villager to follow; drag or pinch to stop.' },
  { title: 'Read', text: 'Tap the stitched cross to show or hide the Loom. It keeps the Scribe’s telling and every conversation from your visit.' },
  { title: 'Watch', text: 'Pause or resume at the top left. Hide chat with the speech bubble and the Loom with the cross. Turn on Villager thread trails in Settings to trace each walk.' },
] as const;

/** The Scribe knows the actual visitor controls, also when no model is connected. */
export function answerVisitorScribe(question: string, wholeVillage = true): string | undefined {
  const text = question.toLowerCase().replace(/[’']/g, '');
  if (/\b(?:loom|transcript|conversation history|read (?:it|the story|our conversation))\b/.test(text)) {
    return 'Open the Loom with the stitched cross at the top, Traveler. I weave what the villagers say, what you ask, and what I tell, in the order it happens. The cloth is for this visit.';
  }
  if (/\b(?:dictat(?:e|ion)|microphone|mic|voice input)\b/.test(text)) {
    return 'Open the speech bubble and tap the little microphone, if your browser offers one. Speak, then pause to send. Tap Stop if you’d rather keep your words as a draft.';
  }
  if (!/\b(?:sounds? like|sound of)\b/.test(text) && /\b(?:sound|audio|volume|mute|unmute|light voice|voices?|silent|cant hear|cannot hear)\b/.test(text)) {
    return 'See the speaker at the top? Touch it to let the village sound through or quiet it again. On your first visit, the voices can take a moment to arrive.';
  }
  if (/\b(?:follow|overhear|eavesdrop|listen in|long press|long tap)\b/.test(text)) {
    return wholeVillage
      ? 'You can hear the whole village, one conversation at a time. Rest a finger on a villager to follow them. Drag or pinch the map to let them go.'
      : 'You’re listening nearby. Hold a villager to follow and hear them up close, or choose Whole village in Settings to hear from farther away.';
  }
  if (/\b(?:zoom|pinch|pan|drag|move (?:the camera|around)|camera|scroll|walk (?:around|over)|map)\b/.test(text)) {
    return 'Drag the cloth with one finger to look around, or pinch with two to draw closer. Tap an empty path if you want your Traveler to walk there.';
  }
  if (/\b(?:ui|interface|controls?|help|guide|how (?:do|can|should) (?:i|we) (?:use|play|start))\b/.test(text)) {
    return 'Tap a villager, then touch the speech bubble to write. Hold a figure to follow and listen. Open the Loom to read what happened, or touch the little question mark in the corner for a reminder.';
  }
  if (/\b(?:talk|speak|ask|address|message|type|choose|select|spinner)\b/.test(text) &&
      /\b(?:how|where|who|which|can i|scribe|spinner)\b/.test(text)) {
    return 'Touch the speech bubble to write, Traveler. Tap a villager or choose a name under Talk to. Choose Everyone to address the village. To speak to me directly, choose The Scribe or begin with @scribe.';
  }
  if (/\b(?:who are you|what are you|whats your name|introduce yourself)\b/.test(text)) {
    return 'I’m the Scribe. I keep the story of this village, stitch by stitch. Talk to me whenever you need me.';
  }
  return undefined;
}

export function routeVisitorQuestion(selectedId: string, text: string): { targetId: string; question: string } {
  const addressedToScribe = /^@(?:scribe|spinner)(?=$|[\s,:])/i;
  return addressedToScribe.test(text)
    ? { targetId: SCRIBE_ID, question: text.replace(addressedToScribe, '').replace(/^[\s,:]+/, '').trim() }
    : { targetId: selectedId, question: text };
}
