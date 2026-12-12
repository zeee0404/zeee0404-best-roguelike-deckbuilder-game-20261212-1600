// input.js — keyboard play: number keys pick cards, E ends the turn.
//
// Mouse is the main way in (click a card, click a foe), but a deckbuilder
// should also fly from the keyboard: 1-9 select or play the card in that
// slot, E or Space ends the turn, Esc cancels targeting or closes overlays,
// D peeks at the deck, M mutes.

export function bindKeys(handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '9') {
      handlers.onCardSlot(Number(key) - 1);
      event.preventDefault();
    } else if (key === 'e' || key === ' ') {
      handlers.onEndTurn();
      event.preventDefault();
    } else if (key === 'escape') {
      handlers.onCancel();
    } else if (key === 'd') {
      handlers.onDeck();
    } else if (key === 'm') {
      handlers.onMute();
    }
  });
}

// First click anywhere unlocks WebAudio (browser autoplay rules).
export function bindAudioUnlock(ensure) {
  const unlock = () => {
    ensure();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}
