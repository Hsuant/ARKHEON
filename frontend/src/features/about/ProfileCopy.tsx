import Link from "next/link";
import type { AboutContent, ProfileItem } from "../../contracts/profile";
import { previewUrl, thumbnailUrl } from "../../models/media";
import { validImage } from "../../contracts/links";
import "./about.css";

function Entry({ item, preview }:{item:ProfileItem;preview:boolean}) {
  const { title, year, detail, href } = item;
  const heading = <>{title}{href && <span aria-hidden="true"> ↗</span>}</>;
  return <li>
    {year && <div className="profile-year">{year}</div>}
    <h4>{!href || preview ? heading : href.startsWith("/") ? <Link href={href}>{heading}</Link> :
      <a href={href}>{heading}</a>}</h4>
    {detail && <p>{detail}</p>}
  </li>;
}

export default function ProfileCopy({ content, preview=false }: { content:AboutContent; preview?:boolean }) {
  return (
    <article className="about-copy">
      <header>
        <div className="profile-label" lang="en">Personal Profile</div>
        {validImage(content.avatar) && <img className="profile-avatar" src={preview ? previewUrl(content.avatar,true) : thumbnailUrl(content.avatar)}
          alt={(content.name || content.headline)+"的头像"}/>}
        <h2>{content.name || content.headline}</h2>
        {content.name && <div className="profile-role">{content.headline}</div>}
        <p>{content.intro}</p>
      </header>
      {content.sections.map((section,i)=><section key={i}>
        <h3>
          <i aria-hidden="true">{String(i+1).padStart(2,"0")}</i>
          {section.title}
          {section.subtitle && <small>{section.subtitle}</small>}
        </h3>
        <div>
          {section.text && <p>{section.text}</p>}
          {!!section.items?.length && <ul>{section.items.map((item,j)=><Entry key={j} item={item} preview={preview}/>)}</ul>}
        </div>
      </section>)}
    </article>
  );
}
