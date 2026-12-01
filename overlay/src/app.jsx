import { useEffect } from 'preact/hooks';
import { BottomNav, ConfirmHost, ToastHost } from './components/ui.jsx';
import { Onboarding } from './screens/Onboarding.jsx';
import { Home } from './screens/Home.jsx';
import { Decks, DeckDetail, DeckForm } from './screens/Decks.jsx';
import { Play, MatchDetail, MatchForm } from './screens/Play.jsx';
import { Qna, QuestionDetail, QuestionForm } from './screens/Qna.jsx';
import { Chats, ChatRoom } from './screens/Chat.jsx';
import { Members, UserProfile, MyPage, Notifs, InstallPage } from './screens/People.jsx';
import { useStore, useRoute, setState, getState } from './lib/store.js';
import { initBackend, db } from './lib/db.js';

let unsubs = [];
let memberSubs = false;
function clearSubs() {
  unsubs.forEach((f) => f && f());
  unsubs = [];
  memberSubs = false;
}

function startMemberSubs(uid) {
  if (memberSubs) return;
  memberSubs = true;
  unsubs.push(db.listen('users', {}, (list) => {
    const members = {};
    list.forEach((u) => { members[u.id] = u; });
    setState({ members, memberList: list });
  }));
  unsubs.push(db.listen('chats', { where: [['members', 'array-contains', uid]] }, (chats) => setState({ chats })));
  unsubs.push(db.listen(`users/${uid}/notifs`, { orderBy: [['createdAt', 'desc']], limit: 60 }, (notifs) => setState({ notifs })));
}

async function boot() {
  try {
    await initBackend();
  } catch (e) {
    console.error(e);
    setState({ booted: true, bootError: String(e && e.message) });
    return;
  }
  setState({ booted: true });
  db.onAuth((u) => {
    clearSubs();
    if (!u) {
      setState({ uid: null, me: null, members: {}, memberList: [], chats: [], notifs: [] });
      return;
    }
    setState({ uid: u.uid, me: undefined });
    const watchMe = () => db.listenDoc('users/' + u.uid, (me) => {
      setState({ me });
      if (me) startMemberSubs(u.uid);
    }, () => {
      setState({ me: null });
      setTimeout(() => { if (getState().uid === u.uid) unsubs.push(watchMe()); }, 3000);
    });
    unsubs.push(watchMe());
  });
}

function Splash() {
  return (
    <div class="splash">
      <img src="icon-192.png" width="88" height="88" alt="" />
    </div>
  );
}

function Shell() {
  const r = useRoute();
  const [a, b, c] = r.parts;
  let screen = null, tab = null;
  if (!a) { screen = <Home />; tab = 'home'; }
  else if (a === 'decks') {
    if (!b) { screen = <Decks />; tab = 'decks'; }
    else if (b === 'new') screen = <DeckForm key="new" />;
    else if (c === 'edit') screen = <DeckForm key={b} id={b} />;
    else screen = <DeckDetail key={b} id={b} />;
  } else if (a === 'play') {
    if (!b) { screen = <Play />; tab = 'play'; }
    else if (b === 'new') screen = <MatchForm key="new" />;
    else if (c === 'edit') screen = <MatchForm key={b} id={b} />;
    else screen = <MatchDetail key={b} id={b} />;
  } else if (a === 'qna') {
    if (!b) { screen = <Qna />; tab = 'qna'; }
    else if (b === 'new') screen = <QuestionForm key="new" />;
    else if (c === 'edit') screen = <QuestionForm key={b} id={b} />;
    else screen = <QuestionDetail key={b} id={b} />;
  } else if (a === 'chat') {
    if (!b) { screen = <Chats />; tab = 'chat'; }
    else screen = <ChatRoom key={b} uid={b} />;
  } else if (a === 'members') screen = <Members pick={r.query.get('pick')} />;
  else if (a === 'u' && b) screen = <UserProfile key={b} uid={b} />;
  else if (a === 'me') screen = <MyPage />;
  else if (a === 'notifs') screen = <Notifs />;
  else if (a === 'install') screen = <InstallPage />;
  else { screen = <Home />; tab = 'home'; }

  useEffect(() => { window.scrollTo(0, 0); }, [r.path]);

  return (
    <div class={'shell' + (tab ? ' has-nav' : '')}>
      <main key={r.path} class="view">{screen}</main>
      {tab && <BottomNav active={tab} />}
    </div>
  );
}

export function App() {
  const s = useStore();
  useEffect(() => { boot(); }, []);
  let body;
  if (s.bootError) body = <div class="splash err"><p>앱을 여는 중 문제가 생겼어요. 새로고침해 주세요.</p></div>;
  else if (s.joining) body = <Onboarding />;
  else if (!s.booted || s.uid === undefined || (s.uid && s.me === undefined)) body = <Splash />;
  else if (!s.uid || !s.me) body = <Onboarding />;
  else body = <Shell />;
  return (
    <>
      {body}
      <ConfirmHost />
      <ToastHost />
    </>
  );
}

export { getState };
