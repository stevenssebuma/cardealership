import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { neonAuthClient } from "../services/neonAuthClient";

export function RegisterForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");

    try {
      const result = await neonAuthClient.signUp.email({
        email: email.trim(),
        password,
        name: name.trim(),
      });
      if (result.error) {
        setMessage(result.error.message || "Unable to create your account.");
        return;
      }

      const session = await neonAuthClient.getSession();
      if (session.error) {
        setMessage("Your account was created. Sign in to confirm your session.");
        return;
      }
      const signedInEmail = session.data?.user?.email;
      setCurrentUser(signedInEmail || null);
      setMessage(signedInEmail
        ? "Your account is ready and signed in."
        : "Your account was created. Check your email if verification is required.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create your account.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="space-y-6" onSubmit={handleSubmit}>
      <div>
        <h2 className="text-3xl font-bold mb-2">Create Account</h2>
        <p className="text-sm text-muted-foreground">
          Create your account with secure email and password sign-up.
        </p>
      </div>

      {message && (
        <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm" role="status" aria-live="polite">
          {message}{currentUser && <p className="mt-2 font-medium">Signed in as {currentUser}</p>}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="signup-name">Full name</Label>
        <Input
          id="signup-name"
          name="name"
          autoComplete="name"
          placeholder="Full name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="h-12"
          disabled={submitting}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="signup-email">Email address</Label>
      <Input
        id="signup-email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="Email Address"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        className="h-12"
        disabled={submitting}
        required
      />
      </div>
      <div className="space-y-2">
        <Label htmlFor="signup-password">Password</Label>
      <Input
        id="signup-password"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="Password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        className="h-12"
        minLength={8}
        disabled={submitting}
        required
      />
      </div>

      <Button
        type="submit"
        disabled={submitting}
        className="w-full h-12 bg-primary text-white hover:bg-primary/90"
      >
        {submitting ? "Creating account..." : "Create Account"}
      </Button>

      <p className="text-sm text-muted-foreground text-center">
        Already have an account?{" "}
        <Link to="/login" className="text-primary font-semibold hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
