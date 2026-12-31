import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Gamepad2, X, Trophy, MessageCircle, RotateCcw, Flag } from "lucide-react";
import { Button } from "./ui/button";
import { getSocket, subscribe } from "../socket/socket.js";
import { toast } from "react-toastify";

export default function TicTacToeMatch({ conversationId, peer, user }) {
  const [invite, setInvite] = useState(null);
  const [sent, setSent] = useState(false);
  const [game, setGame] = useState(null);
  const [hidden, setHidden] = useState(false);
  const [replayAccepted, setReplayAccepted] = useState([]);
  const [resignConfirm, setResignConfirm] = useState(false);

  useEffect(() => {
    if (!conversationId) return;
    const stopInvite = subscribe("game:invite-received", (next) => { if (next.conversationId === conversationId) setInvite(next); });
    const stopSent = subscribe("game:invite-sent", ({ peer: name }) => { setSent(true); toast.info(`Tic-Tac-Toe invite sent to ${name}.`); });
    const stopDeclined = subscribe("game:invite-declined", ({ id, username }) => { setInvite((current) => current?.id === id ? null : current); setSent(false); toast.info(`${username} declined the match.`); });
    const stopExpired = subscribe("game:invite-expired", () => { setInvite(null); setSent(false); toast.info("The game invite expired."); });
    const stopState = subscribe("game:state", (next) => { if (next.conversationId === conversationId) { setGame(next); setInvite(null); setSent(false); setHidden(false); setReplayAccepted(next.rematch || []); } });
    const stopClose = subscribe("game:closed", ({ id }) => { setGame((current) => current?.id === id ? null : current); setHidden(false); });
    const stopReplay = subscribe("game:rematch-progress", ({ id, accepted }) => { setGame((current) => current?.id === id ? { ...current, rematch: accepted } : current); setReplayAccepted(accepted); });
    const stopReplayDeclined = subscribe("game:rematch-declined", ({ id, username }) => { setReplayAccepted([]); setGame((current) => current?.id === id ? { ...current, rematch: [] } : current); toast.info(`${username} isn't ready for a rematch.`); });
    const stopError = subscribe("game:error", (message) => { setSent(false); toast.error(message); });
    getSocket()?.emit("game:resume");
    return () => [stopInvite, stopSent, stopDeclined, stopExpired, stopState, stopClose, stopReplay, stopReplayDeclined, stopError].forEach((stop) => stop?.());
  }, [conversationId]);

  const meIndex = game?.players.findIndex((player) => player.id === String(user?._id)) ?? -1;
  const mine = meIndex >= 0 && game?.turn === meIndex;
  const opponent = game?.players.find((player) => player.id !== String(user?._id));
  const sendInvite = () => { setSent(true); getSocket()?.emit("game:invite", { conversationId }); };
  const closeMatch = () => { getSocket()?.emit("game:close", { id: game.id }); setGame(null); };
  const askReplay = () => getSocket()?.emit("game:rematch", { id: game.id });
  const acceptReplay = () => getSocket()?.emit("game:rematch", { id: game.id, accept: true });
  const resign = () => { getSocket()?.emit("game:resign", { id: game.id }); setResignConfirm(false); };

  return <>
    <Button variant="ghost" size="icon" onClick={game ? () => setHidden(false) : sendInvite} disabled={!peer || sent} aria-label={game ? "Open Tic-Tac-Toe match" : "Invite chat partner to Tic-Tac-Toe"} title={game ? "Open match" : "Play Tic-Tac-Toe"}>
      <Gamepad2 className={sent ? "animate-pulse text-primary" : ""} size={20} />
    </Button>
    {sent && !game && <div className="fixed left-1/2 top-20 z-[130] w-[min(92vw,380px)] -translate-x-1/2 rounded-2xl border bg-background p-4 shadow-xl animate-in fade-in slide-in-from-top-2"><p className="font-semibold">Invite sent to {peer?.username}</p><p className="mt-1 text-sm text-muted-foreground">The chat stays right here. The match opens after they accept.</p><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full w-1/2 animate-pulse rounded-full bg-primary" /></div></div>}
    {invite && !game && <div className="fixed left-1/2 top-20 z-[130] w-[min(92vw,400px)] -translate-x-1/2 rounded-2xl border bg-background p-4 shadow-xl animate-in fade-in slide-in-from-top-2"><div className="flex items-center gap-3"><Gamepad2 className="text-primary" /><div><p className="font-semibold">{invite.from} wants to play</p><p className="text-sm text-muted-foreground">Tic-Tac-Toe · this chat stays available</p></div></div><div className="mt-3 flex gap-2"><Button className="flex-1" onClick={() => getSocket()?.emit("game:respond", { id: invite.id, accept: true })}>Accept match</Button><Button variant="outline" className="flex-1" onClick={() => { getSocket()?.emit("game:respond", { id: invite.id, accept: false }); setInvite(null); }}>Decline</Button></div></div>}
    {game && hidden && <Button onClick={() => setHidden(false)} className="fixed bottom-24 right-4 z-[110] rounded-full shadow-xl animate-in slide-in-from-bottom-3"><Gamepad2 className="mr-2" size={18} />Return to match</Button>}
    {game && !hidden && createPortal(<section className="fixed inset-0 z-[9999] flex h-[100dvh] w-[100vw] flex-col overflow-hidden bg-gradient-to-br from-background via-background to-primary/10 animate-in fade-in duration-200" aria-label="Tic-Tac-Toe match">
      <header className="flex items-center gap-3 border-b bg-background/90 px-4 py-3 shadow-sm backdrop-blur"><Gamepad2 className="text-primary" /><div className="min-w-0 flex-1"><h2 className="font-bold">Tic-Tac-Toe</h2><p className="text-xs text-muted-foreground">{game.status === "playing" ? (mine ? "Your turn" : `${opponent?.username}'s turn`) : "Match complete"}</p></div><Button variant="outline" onClick={() => setHidden(true)}><MessageCircle className="mr-2" size={17} />Chat</Button><Button variant="ghost" size="icon" onClick={() => setHidden(true)} aria-label="Close game view and return to chat" title="Close game view (match continues)"><X /></Button></header>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-4 sm:p-8">
        <div className="mb-6 flex w-full max-w-2xl items-center justify-between gap-3"><div className={`flex-1 rounded-2xl border p-3 transition-all ${game.players[meIndex]?.id === game.players[0].id && game.status === "playing" && mine || game.players[0].id !== String(user?._id) && !mine && game.status === "playing" ? "border-primary bg-primary/10 shadow-md" : "bg-background/70"}`}><span className="block truncate font-bold">{game.players[0].username} <span className="text-primary">· {game.players[0].symbol}</span></span><span className="text-xs text-muted-foreground">{game.players[0].id === String(user?._id) ? "You" : "Opponent"}</span></div><span className="rounded-full bg-muted px-3 py-1 text-xs font-black">VS</span><div className={`flex-1 rounded-2xl border p-3 text-right transition-all ${game.players[1].id === String(user?._id) && mine || game.players[1].id !== String(user?._id) && !mine && game.status === "playing" ? "border-primary bg-primary/10 shadow-md" : "bg-background/70"}`}><span className="block truncate font-bold">{game.players[1].username} <span className="text-primary">· {game.players[1].symbol}</span></span><span className="text-xs text-muted-foreground">{game.players[1].id === String(user?._id) ? "You" : "Opponent"}</span></div></div>
        <div className="grid w-[min(78vw,70vh,680px)] grid-cols-3 gap-2.5 sm:gap-4">{game.board.map((mark, cell) => <button key={cell} disabled={Boolean(mark) || game.status !== "playing" || !mine} onClick={() => getSocket()?.emit("game:move", { id: game.id, cell })} className={`aspect-square rounded-3xl border-2 bg-background/80 text-6xl font-black shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg active:scale-95 disabled:cursor-default disabled:hover:translate-y-0 sm:text-8xl ${mark === "X" ? "text-primary" : "text-rose-500"}`}>{mark && <span className="inline-block animate-in zoom-in-50 duration-200">{mark}</span>}</button>)}</div>
        {game.status === "finished" && <div className="mt-6 w-full max-w-xl rounded-3xl border bg-background/90 p-5 text-center shadow-xl animate-in zoom-in-95 duration-300"><Trophy className="mx-auto mb-2 text-amber-500" size={38} /><h3 className="text-2xl font-black">{game.winner === "draw" ? "It’s a draw!" : game.winner === String(user?._id) ? "You win!" : game.reason === "resigned" ? `${opponent?.username} wins by resignation` : `${opponent?.username} wins!`}</h3><p className="mt-1 text-sm text-muted-foreground">{game.winner === String(user?._id) ? "Great moves. Ready for another?" : "Want to play again?"}</p><div className="mt-4 flex flex-wrap justify-center gap-2">{!replayAccepted.includes(String(user?._id)) ? <Button onClick={meIndex >= 0 && replayAccepted.length > 0 ? acceptReplay : askReplay}><RotateCcw className="mr-2" size={17} />{replayAccepted.length ? "Accept replay" : "Replay"}</Button> : <Button disabled><RotateCcw className="mr-2 animate-spin" size={17} />Waiting for {opponent?.username}…</Button>}<Button variant="outline" onClick={closeMatch}><X className="mr-2" size={16} />Close match</Button></div></div>}
        {game.status === "playing" && <div className="mt-5 flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${mine ? "animate-pulse bg-emerald-500" : "bg-muted-foreground/40"}`} /><p className="text-sm text-muted-foreground">{mine ? "Your move — tap a square" : `Waiting for ${opponent?.username}`}</p><Button variant="ghost" size="sm" className="ml-2 text-muted-foreground" onClick={() => setResignConfirm(true)}><Flag className="mr-1.5" size={14} />Resign</Button></div>}
      </div>
      {resignConfirm && <div className="fixed inset-0 z-[130] grid place-items-center bg-black/45 p-4"><div className="w-full max-w-sm rounded-2xl border bg-background p-5 shadow-2xl animate-in zoom-in-95"><h3 className="text-lg font-bold">Resign this match?</h3><p className="mt-1 text-sm text-muted-foreground">{opponent?.username} will win the match.</p><div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setResignConfirm(false)}>Keep playing</Button><Button variant="destructive" onClick={resign}>Resign</Button></div></div></div>}
    </section>, document.body)}
  </>;
}
