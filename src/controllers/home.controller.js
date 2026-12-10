const getHomePage = (req, res) => {
  res.render("pages/home", {
    title: "My Portfolio",
    page: "home",
  });
};

module.exports = {
  getHomePage,
};
