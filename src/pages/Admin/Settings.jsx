import { useState, useEffect } from "react";
import { supabase } from "../../supabaseClient";
import Button from "../../components/Button";
import Input from "../../components/Input";
import Modal from "../../components/Modal";
import Card from "../../components/Card";
import Select from "../../components/Select";
import { useConfirm } from "../../components/ConfirmDialog";

export default function Settings({ profile, theme }) {
  const confirm = useConfirm();
  const isAdmin = profile?.role === "administrator";
  const [tab, setTab] = useState("account");

  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userErr, setUserErr] = useState("");
  const [addModal, setAddModal] = useState(false);
  const [newUser, setNewUser] = useState({ email: "", password: "", full_name: "", username: "", role: "operator" });
  const [adding, setAdding] = useState(false);
  const [addErr, setAddErr] = useState("");
  const [addOk, setAddOk] = useState("");

  const [pw, setPw] = useState({ next: "", confirm: "" });
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");

  const [emailNew, setEmailNew] = useState("");
  const [emailMsg, setEmailMsg] = useState("");
  const [emailErr, setEmailErr] = useState("");

  const [notes, setNotes] = useState([]);
  const [noteText, setNoteText] = useState("");

  const [messages, setMessages] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [msgTo, setMsgTo] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [editMsgId, setEditMsgId] = useState(null);
  const [editMsgBody, setEditMsgBody] = useState("");

  useEffect(() => {
    if (isAdmin) loadUsers();
    loadNotes(); loadMessages(); loadAllUsers();
  }, []);

  async function loadAllUsers() {
    const { data } = await supabase.from("app_users").select("id, full_name, role");
    if (data) setAllUsers(data);
  }
  const nameOf = (id) => allUsers.find((u) => u.id === id)?.full_name || "—";

  async function loadUsers() {
    setLoadingUsers(true); setUserErr("");
    try {
      const { data, error } = await supabase.from("app_users").select("*").order("created_at");
      if (error) throw error;
      setUsers(data);
    } catch (e) { setUserErr("Couldn't load users. Please refresh and try again."); }
    setLoadingUsers(false);
  }

  async function addUser() {
    if (!newUser.email.trim() || !newUser.password || !newUser.full_name.trim() || !newUser.username.trim()) return setAddErr("All fields required.");
    if (newUser.password.length < 6) return setAddErr("Password must be 6+ characters.");
    setAdding(true); setAddErr(""); setAddOk("");
    try {
      const { data, error } = await supabase.functions.invoke("create-user", {
        body: { email: newUser.email.trim(), password: newUser.password, full_name: newUser.full_name.trim(), username: newUser.username.trim(), role: newUser.role },
      });
      if (error || data?.error) throw new Error();
      setAddOk("User created. Give them their email + password.");
      setNewUser({ email: "", password: "", full_name: "", username: "", role: "operator" });
      loadUsers();
    } catch (e) { setAddErr("Couldn't create the user. Check the details and try again."); }
    setAdding(false);
  }

  async function toggleActive(u) {
    try {
      const { error } = await supabase.from("app_users").update({ is_active: !u.is_active }).eq("id", u.id);
      if (error) throw error;
      loadUsers();
    } catch (e) { setUserErr("Couldn't update the user. Please try again."); }
  }

  async function removeUser(u) {
    if (u.id === profile.id) { await confirm({ title: "Not allowed", message: "You can't remove your own account.", confirmLabel: "OK", cancelLabel: "Close", danger: false }); return; }
    const ok = await confirm({ title: `Remove ${u.full_name}?`, message: "Their login is deleted and email freed. Their logged records stay (shown as \"—\").", confirmLabel: "Remove" });
    if (!ok) return;
    try {
      const { data, error } = await supabase.functions.invoke("delete-user", { body: { user_id: u.id } });
      if (error || data?.error) throw new Error();
      loadUsers();
    } catch (e) { setUserErr("Couldn't remove the user. Please try again."); }
  }

  async function changePassword() {
    setPwMsg(""); setPwErr("");
    if (pw.next.length < 6) return setPwErr("Password must be 6+ characters.");
    if (pw.next !== pw.confirm) return setPwErr("Passwords don't match.");
    try {
      const { error } = await supabase.auth.updateUser({ password: pw.next });
      if (error) throw error;
      setPwMsg("Password updated."); setPw({ next: "", confirm: "" });
    } catch (e) { setPwErr("Couldn't update password. Please try again."); }
  }

  async function changeEmail() {
    setEmailMsg(""); setEmailErr("");
    if (!emailNew.trim()) return setEmailErr("Enter a new email.");
    try {
      const { error } = await supabase.auth.updateUser({ email: emailNew.trim() });
      if (error) throw error;
      setEmailMsg("Email updated."); setEmailNew("");
    } catch (e) { setEmailErr("Couldn't update email. Please try again."); }
  }

  async function loadNotes() {
    const { data } = await supabase.from("notes").select("*").eq("user_id", profile.id).order("created_at", { ascending: false });
    if (data) setNotes(data);
  }
  async function addNote() {
    if (!noteText.trim()) return;
    const { error } = await supabase.from("notes").insert({ user_id: profile.id, content: noteText.trim() });
    if (!error) { setNoteText(""); loadNotes(); }
  }
  async function deleteNote(id) {
    const ok = await confirm({ title: "Delete note?", message: "This cannot be undone.", confirmLabel: "Delete" });
    if (!ok) return;
    await supabase.from("notes").delete().eq("id", id); loadNotes();
  }

  async function loadMessages() {
    const { data } = await supabase.from("messages").select("*").order("created_at", { ascending: false });
    if (data) setMessages(data);
  }
  async function sendMessage() {
    if (!msgTo || !msgBody.trim()) return;
    const { error } = await supabase.from("messages").insert({ from_user: profile.id, to_user: msgTo, body: msgBody.trim() });
    if (!error) { setMsgBody(""); setMsgTo(""); loadMessages(); }
  }
  function startEditMessage(m) { setEditMsgId(m.id); setEditMsgBody(m.body); }
  function cancelEditMessage() { setEditMsgId(null); setEditMsgBody(""); }
  async function saveEditMessage(id) {
    if (!editMsgBody.trim()) return;
    const { error } = await supabase.from("messages").update({ body: editMsgBody.trim() }).eq("id", id);
    if (!error) { setEditMsgId(null); setEditMsgBody(""); loadMessages(); }
  }
  async function deleteMessage(id) {
    const ok = await confirm({ title: "Delete message?", message: "This can't be undone.", confirmLabel: "Delete" });
    if (!ok) return;
    const { error } = await supabase.from("messages").delete().eq("id", id);
    if (!error) loadMessages();
  }

  const tabs = [
    { key: "account", label: "My Account" },
    ...(isAdmin ? [{ key: "users", label: "Users" }] : []),
    { key: "notes", label: "Notes" },
    { key: "messages", label: "Messages" },
    { key: "appearance", label: "Appearance" },
  ];
  const recipients = isAdmin ? allUsers.filter((u) => u.id !== profile.id) : allUsers.filter((u) => u.role === "administrator" && u.id !== profile.id);

  return (
    <div>
      <h1 className="text-xl font-semibold text-ink mb-1">Settings</h1>
      <p className="text-ink-soft mb-6">Your account, notes, messages, and appearance.</p>

      <div className="flex gap-1 mb-6 border-b border-gray-100">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition ${tab === t.key ? "border-brand text-brand" : "border-transparent text-ink-soft hover:text-ink"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "account" && (
        <div className="max-w-md space-y-6">
          <Card>
            <h3 className="font-semibold text-ink mb-3">Profile</h3>
            <p className="text-sm text-ink-soft">Name: <span className="text-ink">{profile.full_name}</span></p>
            <p className="text-sm text-ink-soft">Username: <span className="text-ink">{profile.username}</span></p>
            <p className="text-sm text-ink-soft capitalize">Role: <span className="text-ink">{profile.role}</span></p>
          </Card>
          <Card>
            <h3 className="font-semibold text-ink mb-3">Change Password</h3>
            <Input label="New Password" type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            <Input label="Confirm Password" type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            {pwErr && <p className="text-sm text-red-500 mb-3">{pwErr}</p>}
            {pwMsg && <p className="text-sm text-brand mb-3">{pwMsg}</p>}
            <Button onClick={changePassword}>Update Password</Button>
          </Card>
          <Card>
            <h3 className="font-semibold text-ink mb-3">Change Email</h3>
            <Input label="New Email" type="email" value={emailNew} onChange={(e) => setEmailNew(e.target.value)} />
            {emailErr && <p className="text-sm text-red-500 mb-3">{emailErr}</p>}
            {emailMsg && <p className="text-sm text-brand mb-3">{emailMsg}</p>}
            <Button onClick={changeEmail}>Update Email</Button>
          </Card>
        </div>
      )}

      {tab === "users" && isAdmin && (
        <div>
          <div className="flex justify-end mb-4"><Button onClick={() => { setAddErr(""); setAddOk(""); setAddModal(true); }}>+ Add User</Button></div>
          {userErr && <div className="mb-4 px-4 py-2 rounded-lg bg-red-50 text-red-600 text-sm">{userErr}</div>}
          {loadingUsers ? <p className="text-ink-faint">Loading…</p> : (
            <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-ink-soft text-left"><tr>
                  <th className="px-4 py-3 font-medium">Name</th><th className="px-4 py-3 font-medium">Username</th><th className="px-4 py-3 font-medium">Role</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-t border-gray-100">
                      <td className="px-4 py-3 text-ink font-medium">{u.full_name}</td>
                      <td className="px-4 py-3 text-ink-soft">{u.username}</td>
                      <td className="px-4 py-3 text-ink-soft capitalize">{u.role}</td>
                      <td className="px-4 py-3"><span className={`text-xs px-2 py-1 rounded-full font-medium ${u.is_active ? "bg-brand-light text-brand" : "bg-gray-100 text-ink-soft"}`}>{u.is_active ? "Active" : "Inactive"}</span></td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button onClick={() => toggleActive(u)} className="text-brand hover:underline mr-3">{u.is_active ? "Deactivate" : "Activate"}</button>
                        <button onClick={() => removeUser(u)} className="text-red-500 hover:underline">Remove</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "notes" && (
        <div className="max-w-2xl">
          <Card className="mb-4">
            <h3 className="font-semibold text-ink mb-3">New note</h3>
            <textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} rows={3} placeholder="Plans, schedules, reminders."
              className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand focus:ring-1 focus:ring-brand outline-none text-ink mb-3" />
            <Button onClick={addNote}>Save Note</Button>
          </Card>
          <div className="space-y-2">
            {notes.length === 0 ? <p className="text-ink-faint text-sm">No notes yet.</p> : notes.map((n) => (
              <Card key={n.id}>
                <div className="flex justify-between items-start">
                  <p className="text-sm text-ink whitespace-pre-wrap">{n.content}</p>
                  <button onClick={() => deleteNote(n.id)} className="text-xs text-red-500 hover:underline ml-4">Delete</button>
                </div>
                <p className="text-xs text-ink-faint mt-2">{new Date(n.created_at).toLocaleString()}</p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === "messages" && (
        <div className="max-w-2xl">
          <Card className="mb-4">
            <h3 className="font-semibold text-ink mb-3">Send a message</h3>
            <div className="mb-3">
              <label className="block text-sm font-medium text-ink-soft mb-1">To</label>
              <Select value={msgTo} onChange={(v) => setMsgTo(v)} placeholder="Select recipient…"
                options={recipients.map((u) => ({ value: u.id, label: `${u.full_name} (${u.role})` }))} />
            </div>
            <textarea value={msgBody} onChange={(e) => setMsgBody(e.target.value)} rows={3} placeholder="Type your message…"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand focus:ring-1 focus:ring-brand outline-none text-ink mb-3" />
            <Button onClick={sendMessage}>Send</Button>
          </Card>
          <div className="space-y-2">
            <h3 className="font-semibold text-ink mb-2">Conversation</h3>
            {messages.length === 0 ? <p className="text-ink-faint text-sm">No messages.</p> : messages.map((m) => {
              const mine = m.from_user === profile.id;
              return (
                <Card key={m.id}>
                  <p className="text-xs text-ink-faint mb-1">{mine ? "You" : nameOf(m.from_user)} → {m.to_user === profile.id ? "You" : nameOf(m.to_user)} · {new Date(m.created_at).toLocaleString()}</p>
                  {editMsgId === m.id ? (
                    <div>
                      <textarea value={editMsgBody} onChange={(e) => setEditMsgBody(e.target.value)} rows={3}
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand focus:ring-1 focus:ring-brand outline-none text-ink mb-2" />
                      <div className="flex gap-2">
                        <Button onClick={() => saveEditMessage(m.id)}>Save</Button>
                        <Button variant="secondary" onClick={cancelEditMessage}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-ink whitespace-pre-wrap">{m.body}</p>
                  )}
                  {mine && editMsgId !== m.id && (
                    <div className="flex gap-3 mt-2">
                      <button onClick={() => startEditMessage(m)} className="text-xs text-brand hover:underline">Edit</button>
                      <button onClick={() => deleteMessage(m.id)} className="text-xs text-red-500 hover:underline">Delete</button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {tab === "appearance" && (
        <Card className="max-w-md">
          <h3 className="font-semibold text-ink mb-4">Appearance</h3>
          <div className="flex items-center justify-between">
            <div><p className="text-sm text-ink font-medium">Dark mode</p><p className="text-xs text-ink-soft">Switch light/dark themes.</p></div>
            <button onClick={theme.toggle} className={`w-12 h-6 rounded-full transition relative ${theme.dark ? "bg-brand" : "bg-gray-300"}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${theme.dark ? "left-6" : "left-0.5"}`} />
            </button>
          </div>
        </Card>
      )}

      <Modal open={addModal} onClose={() => setAddModal(false)} title="Add User">
        <Input label="Full Name" value={newUser.full_name} onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })} />
        <Input label="Username" value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} />
        <Input label="Email (their login)" type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
        <Input label="Default Password" type="text" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} placeholder="They can change it later" />
        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">Role</label>
          <Select value={newUser.role} onChange={(v) => setNewUser({ ...newUser, role: v })}
            options={[{ value: "operator", label: "Operator" }, { value: "administrator", label: "Administrator" }]} />
        </div>
        {addErr && <p className="text-sm text-red-500 mb-3">{addErr}</p>}
        {addOk && <p className="text-sm text-brand mb-3">{addOk}</p>}
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="secondary" onClick={() => setAddModal(false)}>Cancel</Button>
          <Button onClick={addUser} disabled={adding}>{adding ? "Creating…" : "Create User"}</Button>
        </div>
      </Modal>
    </div>
  );
}