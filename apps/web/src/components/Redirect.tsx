import { useEffect } from "react";
import { navigate } from "../lib/router";

/** Sends the player to another screen as soon as it renders, without leaving a blank page. */
export function Redirect({ to }: { to: string }) {
  useEffect(() => {
    navigate(to);
  }, [to]);
  return null;
}
