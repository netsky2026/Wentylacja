import axios from "axios";
import { toast } from "sonner";

const nameFrom = (cd, url) => (/filename="?([^";]+)"?/.exec(cd || "") || [])[1] || url.split("?")[0].split("/").pop();

// Download inside the app (PWA has no back button when navigating to a file URL)
export const downloadFile = async (url) => {
  const id = toast.loading("…");
  try {
    const res = await axios.get(url, { responseType: "blob" });
    const name = nameFrom(res.headers["content-disposition"], url);
    const file = new File([res.data], name, { type: res.data.type });
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone;
    const save = () => {
      const href = URL.createObjectURL(file);
      const a = Object.assign(document.createElement("a"), { href, download: name });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 60_000);
    };
    if (standalone && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: name }).catch((e) => { if (e?.name !== "AbortError") save(); });
    } else save();
    toast.dismiss(id);
  } catch (e) {
    toast.error("Nie udało się pobrać pliku", { id });
  }
};

export const DownloadLink = ({ href, children, ...rest }) => (
  <a href={href} onClick={(e) => { e.preventDefault(); if (href) downloadFile(href); }} {...rest}>{children}</a>
);
