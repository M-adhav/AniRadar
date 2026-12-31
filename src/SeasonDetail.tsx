import { ArrowLeftIcon, PosterIcon, StarIcon } from './Icons.tsx'
import { useI18n } from './i18n.tsx'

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
    inList?: boolean
    adding?: boolean
    onAdd?: () => void
}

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
    inList = true,
    adding = false,
    onAdd,
}: Props) {
    const { t } = useI18n()

    const watchOptions: { id: Watch; label: string }[] = [
        { id: 'watching', label: t.watching },
        { id: 'planned', label: t.planned },
        { id: 'completed', label: t.completed },
    ]

    let releasedText = t.unknown
    if (status === 'NOT_YET_RELEASED') {
        releasedText = total ? `${t.notReleasedYet} · ${total}` : t.notReleasedYet
    } else if (released !== null) {
        releasedText = total ? `${released} / ${total}` : String(released)
    }

    return (
        <div className="detail">
            <button className="back-button" onClick={onBack}>
                <ArrowLeftIcon size={14} />
                {t.back}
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

                        {inList ? (
                            <select
                                className={`watch-select ${watch}`}
                                value={watch}
                                onChange={(event) => onWatch(event.target.value as Watch)}
                            >
                                {watchOptions.map((option) => (
                                    <option key={option.id} value={option.id}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        ) : onAdd ? (
                            <button
                                className="detail-add-btn"
                                disabled={adding}
                                onClick={onAdd}
                            >
                                {adding ? t.adding : t.add}
                            </button>
                        ) : null}
                    </div>
                </div>
            </div>

            <div className="detail-block">
                <h3>{t.episodeDetails}</h3>

                <div className="facts">
                    <div className="fact">
                        <span className="fact-label">{t.releasedLabel}</span>
                        <span className="fact-value">{releasedText}</span>
                    </div>

                    <div className="fact">
                        <span className="fact-label">{t.nextReleaseLabel}</span>
                        <span className="fact-value">{nextRelease}</span>
                    </div>
                </div>
            </div>

            {description && (
                <div className="detail-block">
                    <h3>{t.synopsis}</h3>
                    <p className="detail-desc">{description}</p>
                </div>
            )}
        </div>
    )
}
