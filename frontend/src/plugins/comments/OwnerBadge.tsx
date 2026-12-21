import "./owner.css";

export default function OwnerBadge() {
  return <span className="owner-badge" title="由博主在编辑室发布">
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 20 20" fill="none"
      stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 2 17 5v5q0 5-7 8-7-3-7-8V5zM7 10l2 2 4-4"/>
    </svg>博主
  </span>;
}
