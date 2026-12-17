import { describe, expect, it } from "vitest";
import { notesFromMusicXml } from "./sheet-ai";

describe("musicxml from the sheet reader", () => {
  it("keeps the higher note of a chord and skips rests", () => {
    const xml = `<?xml version="1.0"?>
      <score-partwise>
        <part>
          <measure>
            <attributes>
              <divisions>1</divisions>
              <time><beats>4</beats><beat-type>4</beat-type></time>
            </attributes>
            <sound tempo="100"/>
            <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration></note>
            <note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration></note>
            <note><rest/><duration>1</duration></note>
            <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration></note>
          </measure>
        </part>
      </score-partwise>`;
    const song = notesFromMusicXml(xml);
    expect(song?.bpm).toBe(100);
    expect(song?.notes.map((note) => note.midi)).toEqual([64, 67]);
    expect(song?.notes[0].durationBeats).toBe(1);
    expect(song?.notes[1].startBeat).toBe(2);
    expect(song?.notes[1].durationBeats).toBe(2);
  });
});