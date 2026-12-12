import StudioDesk from "@/components/StudioDesk";
import { readStickers } from "@/lib/archivePagesStore";

export default async function Home() {
  const stickers = await readStickers();
  return <StudioDesk stickers={stickers} />;
}
