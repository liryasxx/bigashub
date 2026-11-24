import { useState } from "react";

export function GrainMark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M15 29V7m0 9C5 16 4 10 5 5c8 0 11 4 10 11Zm2 6C27 22 29 15 27 9c-8 0-11 5-10 13Z" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m7 8 7 7m10-2-7 8" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

const ricePhotos = {
  "White Rice": ["white-rice", "Takeaway", "3.0", "Thai_jasmine_rice_uncooked.jpg"],
  "Brown Rice": ["brown-rice", "Fir0002 / Flagstaffotos", "3.0", "Brown_rice.jpg"],
  "Red Rice": ["red-rice", "Uday patel zz", "4.0", "Red_rice.jpg"],
  "Black Rice": ["black-rice", "Obsidian Soul", "CC0", "Balatinaw_(or_Balatinao)_black_rice_from_the_Philippines_01.jpg"],
  "Glutinous Rice": ["glutinous-rice", "Takeaway", "4.0", "2014_uncooked_Thai_glutinous_rice.jpg"],
};

export function RiceArt({ category = "White Rice", name = "Rice", src, large = false, priority = false }) {
  const photo = ricePhotos[category];
  const image = src?.trim() || (photo ? `/images/rice/${photo[0]}.jpg` : "");
  const [failed, setFailed] = useState(null);
  return (
    <figure className={"rice-art rice-photo" + (large ? " large" : "")}>
      {image && failed !== image ? (
        <img src={image} alt={src ? `${name}: supplier product packaging` : `${name}: representative ${category.toLowerCase()} grains`}
          loading={large || priority ? "eager" : "lazy"} decoding="async"
          onError={() => setFailed(image)} />
      ) : <span className="rice-photo-fallback">Photo unavailable</span>}
      <figcaption className="rice-photo-note">{src ? "Supplier packaging · demo repack sizes" : "Representative grain photo"}</figcaption>
    </figure>
  );
}

export function RicePhotoCredits() {
  return (
    <details className="rice-photo-credits">
      <summary>Photo credits</summary>
      <p>Product images: <a href="https://sunnywoodrice.com/shop/" target="_blank" rel="noreferrer">Sunnywood</a> and <a href="https://www.falo.ph/" target="_blank" rel="noreferrer">FALO</a>. <a href="/images/rice/products/catalog.json" target="_blank" rel="noreferrer">Individual image sources</a>. Packaging is shown as a reference; Bigasan uses sample prices and demo repack sizes.</p>
      <p>Actual photos illustrate rice types, not verified product batches or origins. Previews are resized/cropped for display.</p>
      <ul>{Object.entries(ricePhotos).map(([type, p]) => (
        <li key={type}>
          {type}: {p[1]} · {" "}
          <a href={`https://commons.wikimedia.org/wiki/File:${p[3]}`} target="_blank" rel="noreferrer">Source</a> · {" "}
          <a href={p[2] === "CC0" ? "https://creativecommons.org/publicdomain/zero/1.0/" : `https://creativecommons.org/licenses/by-sa/${p[2]}/`}
            target="_blank" rel="noreferrer">{p[2] === "CC0" ? "CC0" : `CC BY-SA ${p[2]}`}</a>
        </li>
      ))}</ul>
    </details>
  );
}
