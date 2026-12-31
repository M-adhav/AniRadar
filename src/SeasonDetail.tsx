import { ArrowLeftIcon, PosterIcon, StarIcon } from './Icons.tsx'

type Watch = 'watching' | 'planned' | 'completed'

type Props = {
    title: string
    cover: string | null
    info: string
    rating: string | null
    description: string | null
    status: string | null
    released: number | null
    total: number | null
    nextRelease: string
    watch: Watch
    onWatch: (watch: Watch) => void
    onBack: () => void
}

const WATCH_OPTIONS: { id: Watch; label: string }[] = [
    { id: 'watching', label: 'Watching' },
    { id: 'planned', label: 'Plan to watch' },
    { id: 'completed', label: 'Completed' },
]

export default function SeasonDetail({
    title,
    cover,
    info,
    rating,
    description,
    status,
    released,
    total,
    nextRelease,
    watch,
    onWatch,
    onBack,
}: Props) {
    const plural = (count: number) => (count === 1 ? 'episode' : 'episodes')

    let releasedText = 'Unknown'
    if (status === 'NOT_YET_RELEASED') {
        releasedText = total ? `Not released yet · ${total} planned` : 'Not released yet'
    } else if (released !== null) {
        releasedText = total
            ? `${released} / ${total} ${plural(total)} released`
            : `${released} ${plural(released)} released`
    }

    return (
        <div className="detail">
            <button className="back-button" onClick={onBack}>
                <ArrowLeftIcon size={14} />
                Back
            </button>

            <div className="detail-head">
                <div className="detail-cover">
                    {cover ? <img src={cover} alt="" /> : <PosterIcon size={24} />}
                </div>

                <div className="detail-info">
                    <h2>{title}</h2>
                    <p>{info}</p>

                    <div className="detail-badges">
                        {rating && (
                            <span className="rating">
                                <StarIcon size={11} />
                                {rating}
                            </span>
                        )}

                        <select
                            className={`watch-select ${watch}`}
                            value={watch}
                            onChange={(event) => onWatch(event.target.value as Watch)}
                        >
                            {WATCH_OPTIONS.map((option) => (
                                <option key={option.id} value={option.id}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            <div className="detail-block">
                <h3>Episode details</h3>

                <div className="facts">
                    <div className="fact">
                        <span className="fact-label">Released</span>
                        <span className="fact-value">{releasedText}</span>
                    </div>

                    <div className="fact">
                        <span className="fact-label">Next release</span>
                        <span className="fact-value">{nextRelease}</span>
                    </div>
                </div>
            </div>

            {description && (
                <div className="detail-block">
                    <h3>Synopsis</h3>
                    <p className="detail-desc">{description}</p>
                </div>
            )}
        </div>
    )
}
