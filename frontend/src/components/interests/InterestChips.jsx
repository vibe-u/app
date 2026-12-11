import { INTEREST_CATALOG, toggleInterest } from "../../utils/interests";
import {
  FaBook,
  FaFutbol,
  FaGamepad,
  FaHandsHelping,
  FaHeart,
  FaLaptop,
  FaLanguage,
  FaLightbulb,
  FaMusic,
  FaPaintBrush,
  FaFlask,
  FaUsers,
} from "react-icons/fa";
import "./InterestChips.css";

const interestIcons = {
  tecnologia: FaLaptop,
  musica: FaMusic,
  deporte: FaFutbol,
  arte: FaPaintBrush,
  estudio: FaBook,
  idiomas: FaLanguage,
  emprendimiento: FaLightbulb,
  voluntariado: FaHandsHelping,
  "vida-social": FaUsers,
  gaming: FaGamepad,
  ciencia: FaFlask,
  bienestar: FaHeart,
};

const InterestChips = ({
  value = [],
  onChange,
  label = "Intereses",
  hint = "",
  withIcons = false,
}) => (
  <div className="interest-chips">
    {label ? <p className="interest-chips__label">{label}</p> : null}
    {hint ? <p className="interest-chips__hint">{hint}</p> : null}
    <div className="interest-chips__row">
      {INTEREST_CATALOG.map((item) => {
        const active = value.includes(item.id);
        const Icon = withIcons ? interestIcons[item.id] : null;
        return (
          <button
            key={item.id}
            type="button"
            className={`interest-chip${active ? " is-on" : ""}${withIcons ? " interest-chip--with-icon" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onChange?.(toggleInterest(value, item.id));
            }}
            aria-pressed={active}
          >
            {Icon ? <Icon aria-hidden="true" /> : null}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  </div>
);

export default InterestChips;
