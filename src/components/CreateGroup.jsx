import { useEffect, useState } from "react";
import { fetchAllUsers } from "../services/userServices.js";
import { createGroupConversation } from "../services/conversationServices.js";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { toast } from "react-toastify";

export default function CreateGroup({ onCreated }) {
  const [users, setUsers] = useState([]);
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchAllUsers().then((result) => {
      if (result.success) setUsers(result.users);
      else toast.error(result.message || "Could not load people.");
    });
  }, []);

  const toggle = (id) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    const result = await createGroupConversation({ title, participantIds: selected });
    setLoading(false);
    if (!result.success) return toast.error(result.message || "Could not create the group.");
    toast.success("Group created.");
    onCreated?.(result.conversation);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Create a group</h2>
        <p className="text-sm text-muted-foreground">Select at least two other people.</p>
      </div>
      <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} placeholder="Group name" required />
      <div className="max-h-64 overflow-y-auto space-y-2">
        {users.map((person) => (
          <label key={person._id} className="flex items-center gap-3 rounded-lg border p-3 cursor-pointer hover:bg-muted/50">
            <input type="checkbox" checked={selected.includes(person._id)} onChange={() => toggle(person._id)} />
            <span>{person.username}</span>
          </label>
        ))}
      </div>
      <Button type="submit" className="w-full" disabled={loading || selected.length < 2}>
        {loading ? "Creating…" : `Create group${selected.length ? ` (${selected.length + 1})` : ""}`}
      </Button>
    </form>
  );
}
