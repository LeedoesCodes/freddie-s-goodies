// components/products/ProductSearch.jsx
import { useState } from "react";

// Define the types exactly as they appear in your ProductForm
const productTypes = [
  "Chocolate",
  "Candy/Sugary",
  "Chips/Salty",
  "Biscuits/Cookies",
  "Beverage/Sweet",
  "Nuts/Seeds",
  "Dessert",
  "Others",
];

export default function ProductSearch({
  onSearch,
  categories = [],
  units = [],
  selectedCategory = "",
  selectedUnit = "",
  selectedPackagingType = "",
  selectedProductType = "", // <--- NEW PROP
}) {
  const [searchTerm, setSearchTerm] = useState("");

  // Default units if none provided
  const defaultUnits = ["piece", "bag", "pack", "bottle", "can", "box"];
  const availableUnits = units.length > 0 ? units : defaultUnits;

  // Packaging type options
  const packagingTypes = [
    { value: "", label: "All Packaging" },
    { value: "single", label: "Single Items" },
    { value: "bulk", label: "Bulk Packages" },
  ];

  const handleSearchChange = (e) => {
    const term = e.target.value;
    setSearchTerm(term);
    // Pass all current filters plus the new term
    onSearch(
      term,
      selectedCategory,
      selectedUnit,
      selectedPackagingType,
      selectedProductType
    );
  };

  const handleCategoryChange = (e) => {
    const category = e.target.value;
    onSearch(
      searchTerm,
      category,
      selectedUnit,
      selectedPackagingType,
      selectedProductType
    );
  };

  const handleUnitChange = (e) => {
    const unit = e.target.value;
    onSearch(
      searchTerm,
      selectedCategory,
      unit,
      selectedPackagingType,
      selectedProductType
    );
  };

  const handlePackagingTypeChange = (e) => {
    const packagingType = e.target.value;
    onSearch(
      searchTerm,
      selectedCategory,
      selectedUnit,
      packagingType,
      selectedProductType
    );
  };

  // NEW: Handle Product Type Change
  const handleProductTypeChange = (e) => {
    const type = e.target.value;
    onSearch(
      searchTerm,
      selectedCategory,
      selectedUnit,
      selectedPackagingType,
      type
    );
  };

  return (
    <div className="search-filters-container">
      <div className="search-input-group">
        <input
          type="text"
          placeholder="Search products..."
          value={searchTerm}
          onChange={handleSearchChange}
          className="search-input"
        />
      </div>

      <div className="filter-select-group">
        {/* Category Filter */}
        <select
          value={selectedCategory}
          onChange={handleCategoryChange}
          className="filter-select"
        >
          <option value="">All Categories</option>
          {categories.map((cat, idx) => (
            <option key={idx} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        {/* NEW: Product Type Filter */}
        <select
          value={selectedProductType}
          onChange={handleProductTypeChange}
          className="filter-select"
          style={{ minWidth: "140px" }} // Optional: Give it some space
        >
          <option value="">All Types</option>
          {productTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>

        {/* Unit Filter */}
        <select
          value={selectedUnit}
          onChange={handleUnitChange}
          className="filter-select"
        >
          <option value="">All Units</option>
          {availableUnits.map((unit, idx) => (
            <option key={idx} value={unit}>
              {unit.charAt(0).toUpperCase() + unit.slice(1)}
            </option>
          ))}
        </select>

        {/* Packaging Filter */}
        <select
          value={selectedPackagingType}
          onChange={handlePackagingTypeChange}
          className="filter-select"
        >
          {packagingTypes.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
