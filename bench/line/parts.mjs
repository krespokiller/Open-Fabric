// The interview of a large business, part by part, so that the order grows with the business. talk.mjs --parts uses it.
// First the one who talks gets to know the business whole and cuts it in parts. Then it talks of each one until nothing is left and reads it back.
// The order is written chapter by chapter, one for each part and a general one.
// With short, each part is one single round (with again, two): the workshop says how it believes that the part works and asks what only the client knows, and the client corrects it.
const JSON_FORM = '[{"part":"name in the language of the client","about":"what it takes in, in one sentence"}]';

export async function byParts({ say, taker, client, talk, keep, written, short = false, again = false }) {
  const [FEW, MANY] = short ? [3, 6] : [3, 10];
  const reads = () => `# The conversation until now\n\n${written()}`;
  // A task that is not one more turn of the talk goes after the conversation: said before it, the model goes on talking with the client.
  const task = async (what, good, form) => {
    for (let n = 0; n < 3; n++) {
      const text = await say(taker, `# The conversation\n\n${written()}\n\n---\n\n# What you do now\n\nThe client does not read this. ${what}`);
      if (good(text)) return text;
    }
    throw new Error(`${form} could not be read three times in a row`);
  };
  const cutIn = (text) => { try { const x = JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1)); return Array.isArray(x) && x.length >= FEW && x.length <= MANY && x.every((y) => y.part && y.about) ? x : null; } catch { return null; } };
  const workshop = (text) => { talk.push({ who: 'Workshop', text }); keep(); };
  const answers = async (extra) => { talk.push({ who: 'Client', text: await client(extra) }); keep(); };
  const round = async (what, most) => {
    for (let turn = 1; turn <= most; turn++) {
      const asks = await say(`${taker}\n\n${what}\n\nWrite only what you say to the client now, in their language. When you have nothing left to ask, write only the word READY.`, reads());
      if (/^\W*READY\W*$/i.test(asks)) return true;
      workshop(asks);
      await answers();
    }
    return false;
  };

  await round('It is a large business and you will talk of it part by part. First get to know it whole: who takes part in it, what each one wants, what goes on from beginning to end. The details of each part come later.', short ? 2 : 3);
  const parts = cutIn(await task(`You know the business as a whole. Cut it in the parts that you will talk of with the client one by one, between ${FEW} and ${MANY}, so that nothing of the business is left out, also what everybody takes for granted. Answer only with JSON: ${JSON_FORM}`, cutIn, 'the list of parts'));

  let ended = 0;
  for (const x of parts) {
    const others = parts.filter((y) => y !== x).map((y) => y.part).join(', ');
    const about = `Now you talk only of this part: ${x.part}. ${x.about} The others have their own moment: ${others}.`;
    if (short) {
      workshop(await say(`${taker}\n\n${about} There is one single round for it, so make it easy for them to answer. Tell them in everyday words how you believe that this part works in their business from beginning to end, with a figure where there is one, as something they can correct by just looking at it: what they have said already, and what you suppose from knowing businesses like theirs, saying which is which. Then ask what only they can know and would change what is built, the most important first. Between 250 and 400 words in all. Do not ask what any sensible person would decide in the same way: that you decide yourself. Write only what you say to the client now, in their language.`, reads()));
      await answers();
      if (again) await round(`${about} They have just corrected how you believed that it works. Now follow each thing of this part from its birth to its end, with what they told you: who may touch it, until when, what happens if it is done twice, late or by somebody who should not, what each one sees, and what happens exactly at each figure. Ask what is still open there and only they can know, the most costly to guess badly first, eight things at most, each with the answer that you would give yourself so that they only have to say no. Do not ask again what they have already said.`, 1);
      continue;
    }
    if (await round(`${about} Do not ask again what the client has already said. Follow what is kept in this part from its birth to its end, and what each person may do with it.`, 5)) ended++;
    workshop(await say(`${taker}\n\n${about} You have finished asking about it. Read back to the client, briefly and in everyday words, how you have understood this part, with every figure, and say what you will decide yourself. Write only what you say.`, reads()));
    await answers('\n\n---\n\nNow they read back to you one part of what they have understood. You are busy and read it once. Correct what they say that is not so. Of what they do not mention at all about this part, you remember at most two things.');
  }

  const chapters = [];
  const list = [{ part: 'General', about: 'Who takes part and what each one may do, and everything that touches several parts or none of them.' }, ...parts];
  for (const x of list) {
    const others = list.filter((y) => y !== x).map((y) => y.part).join(', ');
    chapters.push(await task(`The conversation is over and nothing more is asked. You write the order for the people who will build it, chapter by chapter. This is the chapter "${x.part}": ${x.about} The others are written apart: ${others}. Put in it everything that the client said of it, complete and exact, with every figure, limit and exception. Where the client corrected something, only the last word counts. ${short ? 'What the client did not say and did not accept is not a rule of theirs: if the builder needs it, put it at the end, under "Decided by the workshop", one line for each thing, and only what is needed. Do not repeat what belongs to another chapter.' : 'Say apart what you decided yourself.'} Do not design the software. Write only the chapter, in Markdown, with its title at the second level.`, (text) => /^\s*##? /.test(text), `the chapter ${x.part}`));
  }
  return { order: chapters.join('\n\n'), parts: parts.map((x) => x.part), ended };
}
